import type { SupabaseClient } from "@supabase/supabase-js";
import {
  generateEmbedding,
  getEmbeddingConfigStatus,
} from "@/lib/ai/embeddings";
import type { DbMemoryRecord } from "@/types/database";

export type RetrievalMode = "hybrid" | "lexical_only" | "lexical_fallback";

export interface RetrievedMemoryItem extends DbMemoryRecord {
  semantic_similarity: number;
  lexical_score: number;
  combined_score: number;
  conflictHint?: string;
}

export interface MemorySearchResponse {
  memories: RetrievedMemoryItem[];
  retrievalMode: RetrievalMode;
  embeddingProvider: string;
  embeddingModel: string | null;
  embeddingNotice: string | null;
  conflictDetected: boolean;
}

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "your",
  "have",
  "will",
  "about",
  "mere",
  "mera",
  "meri",
  "main",
  "mein",
  "karo",
  "kya",
  "hai",
  "hain",
  "ko",
  "ke",
  "ka",
  "ki",
]);

function extractTerms(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9\u0900-\u097f]+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

function jaccardOverlap(aTerms: string[], bTerms: string[]): number {
  if (aTerms.length === 0 || bTerms.length === 0) return 0;
  const setA = new Set(aTerms);
  const setB = new Set(bTerms);
  let overlap = 0;
  for (const t of setA) {
    if (setB.has(t)) overlap++;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : overlap / union;
}

export function scoreLexicalCandidate(
  record: {
    title: string;
    content: string;
    category: string;
    confirmation_status: string;
    importance?: number;
    updated_at: string;
  },
  queryTerms: string[]
): { lexicalScore: number; combinedScore: number } {
  const titleLower = record.title.toLowerCase();
  const bodyLower = `${record.content} ${record.category}`.toLowerCase();

  let hits = 0;
  for (const term of queryTerms) {
    if (titleLower.includes(term)) hits += 2;
    else if (bodyLower.includes(term)) hits += 1;
  }

  const lexicalScore = queryTerms.length > 0 ? Math.min(2, hits / Math.max(1, queryTerms.length)) : 0;
  const confirmedBoost = record.confirmation_status === "confirmed" ? 0.14 : 0;
  const importanceBoost = ((record.importance ?? 3) / 5) * 0.08;
  const ageDays = Math.max(0, (Date.now() - Date.parse(record.updated_at || new Date().toISOString())) / 86_400_000);
  const recencyBoost = 0.05 / (1 + ageDays / 30);

  return {
    lexicalScore,
    combinedScore: lexicalScore * 0.65 + confirmedBoost + importanceBoost + recencyBoost,
  };
}

export function deduplicateAndDetectConflicts(items: RetrievedMemoryItem[]): {
  deduped: RetrievedMemoryItem[];
  conflictDetected: boolean;
} {
  const deduped: RetrievedMemoryItem[] = [];
  const seenSignatures = new Set<string>();

  for (const item of items) {
    const normalizedSig = `${item.title.trim().toLowerCase()}::${item.content
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ")}`;
    if (seenSignatures.has(normalizedSig)) continue;

    const itemTerms = extractTerms(`${item.title} ${item.content}`);
    const nearDup = deduped.find((existing) => {
      const existingTerms = extractTerms(`${existing.title} ${existing.content}`);
      return jaccardOverlap(itemTerms, existingTerms) >= 0.85;
    });
    if (nearDup) continue;

    seenSignatures.add(normalizedSig);
    deduped.push({ ...item });
  }

  let conflictDetected = false;
  for (let i = 0; i < deduped.length; i++) {
    for (let j = i + 1; j < deduped.length; j++) {
      const a = deduped[i];
      const b = deduped[j];
      if (a.category !== b.category) continue;
      if (!["preference", "communication", "decision", "workflow", "confirmed_fact"].includes(a.category)) {
        continue;
      }
      const overlap = jaccardOverlap(
        extractTerms(`${a.title} ${a.content}`),
        extractTerms(`${b.title} ${b.content}`)
      );
      if (overlap >= 0.25) {
        conflictDetected = true;
        const aTime = Date.parse(a.updated_at);
        const bTime = Date.parse(b.updated_at);
        if (aTime >= bTime) {
          b.conflictHint = `Older entry compared to "${a.title}" (${a.updated_at.slice(0, 10)})`;
        } else {
          a.conflictHint = `Older entry compared to "${b.title}" (${b.updated_at.slice(0, 10)})`;
        }
      }
    }
  }

  return { deduped, conflictDetected };
}

function isMissingPhase6Rpc(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return ["PGRST202", "42883", "42703", "42P01"].includes(err.code ?? "");
}

export async function searchWorkspaceMemories(input: {
  supabase: SupabaseClient;
  userId: string;
  workspaceId: string;
  query: string;
  category?: string | null;
  matchCount?: number;
  minSimilarity?: number;
  markRetrieved?: boolean;
  chatRecall?: boolean;
  skipSemanticEmbedding?: boolean;
  scheduleBackgroundTask?: (task: Promise<unknown>) => void;
}): Promise<MemorySearchResponse> {
  const {
    supabase,
    userId,
    workspaceId,
    query,
    category = null,
    matchCount = 8,
    minSimilarity = 0.4,
    markRetrieved = false,
    skipSemanticEmbedding = false,
    scheduleBackgroundTask,
  } = input;

  const trimmedQuery = query.trim();
  const embedConfig = getEmbeddingConfigStatus();
  let queryVectorLiteral: string | null = null;
  let embeddingModel: string | null = embedConfig.model;
  let embeddingNotice: string | null = null;

  if (!skipSemanticEmbedding && trimmedQuery.length >= 3 && embedConfig.configured) {
    const embRes = await generateEmbedding({
      text: trimmedQuery,
      taskType: "query",
      rateLimitKey: `user:${userId}`,
    });
    if (embRes.ok) {
      queryVectorLiteral = embRes.vectorLiteral;
      embeddingModel = embRes.model;
    } else {
      embeddingNotice = embRes.message;
    }
  }

  const { data: rpcRows, error: rpcError } = await supabase.rpc("search_memories_hybrid", {
    p_workspace_id: workspaceId,
    p_query_text: trimmedQuery,
    p_query_embedding: queryVectorLiteral,
    p_embedding_model: embeddingModel,
    p_category: category,
    p_match_count: matchCount,
    p_min_similarity: minSimilarity,
  });

  if (!rpcError && Array.isArray(rpcRows)) {
    const mapped: RetrievedMemoryItem[] = rpcRows.map((row) => ({
      ...(row as DbMemoryRecord),
      semantic_similarity: Number(row.semantic_similarity ?? 0),
      lexical_score: Number(row.lexical_score ?? 0),
      combined_score: Number(row.combined_score ?? 0),
    }));

    // plainto_tsquery ANDs every word. A conversational question can miss
    // confirmed facts when embeddings are unavailable or below threshold.
    const aliases = input.chatRecall ? recallAliases(trimmedQuery) : [];
    if (aliases.length && !mapped.some(m => m.confirmation_status === "confirmed" &&
        extractTerms(m.content).some(word => aliases.includes(word)))) {
      let lookup = supabase.from("memory_records")
        .select("id, workspace_id, owner_id, category, title, content, source, confidence, confirmation_status, visibility, retention_policy, created_at, updated_at")
        .eq("workspace_id", workspaceId).eq("owner_id",userId)
        .eq("confirmation_status","confirmed")
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
        .or(aliases.map(word => `content.ilike.*${word}*`).join(","))
        .order("updated_at",{ascending:false}).limit(20);
      if(category) lookup=lookup.eq("category",category);
      const {data} = await lookup;
      const hits = (data ?? []).filter(row=>extractTerms(row.content).some(word=>aliases.includes(word)))
        .slice(0,2).map(row=>({...row,semantic_similarity:0, lexical_score:1, combined_score:1}));
      mapped.unshift(...hits);
      mapped.splice(matchCount);
    }

    const { deduped, conflictDetected } = deduplicateAndDetectConflicts(mapped);

    if (markRetrieved && deduped.length > 0) {
      const trackPromise = Promise.resolve(
        supabase.rpc("mark_memories_retrieved", {
          p_workspace_id: workspaceId,
          p_memory_ids: deduped.map((d) => d.id),
        })
      ).then(
        () => undefined,
        () => undefined
      );
      if (scheduleBackgroundTask) {
        scheduleBackgroundTask(trackPromise);
      } else {
        await trackPromise;
      }
    }

    return {
      memories: deduped,
      retrievalMode: queryVectorLiteral ? "hybrid" : "lexical_only",
      embeddingProvider: embedConfig.provider,
      embeddingModel,
      embeddingNotice,
      conflictDetected,
    };
  }

  // Graceful fallback when Phase 6 migration 0007 is not yet applied remotely
  const nowIso = new Date().toISOString();
  let fallbackQuery = supabase
    .from("memory_records")
    .select(
      "id, workspace_id, owner_id, category, title, content, source, confidence, confirmation_status, visibility, retention_policy, created_at, updated_at"
    )
    .eq("workspace_id", workspaceId)
    .neq("confirmation_status", "rejected")
    .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
    .order("updated_at", { ascending: false })
    .limit(40);

  if (category) {
    fallbackQuery = fallbackQuery.eq("category", category);
  }

  const { data: rows } = await fallbackQuery;
  const queryTerms = extractTerms(trimmedQuery).slice(0, 12);

  const scored: RetrievedMemoryItem[] = (rows || [])
    .map((row) => {
      const { lexicalScore, combinedScore } = scoreLexicalCandidate(row, queryTerms);
      return {
        ...(row as DbMemoryRecord),
        semantic_similarity: 0,
        lexical_score: lexicalScore,
        combined_score: combinedScore,
      };
    })
    .filter((item) => queryTerms.length === 0 || item.lexical_score > 0)
    .sort((a, b) => b.combined_score - a.combined_score)
    .slice(0, matchCount);

  const { deduped, conflictDetected } = deduplicateAndDetectConflicts(scored);

  return {
    memories: deduped,
    retrievalMode: isMissingPhase6Rpc(rpcError) ? "lexical_fallback" : "lexical_only",
    embeddingProvider: embedConfig.provider,
    embeddingModel,
    embeddingNotice: isMissingPhase6Rpc(rpcError)
      ? "Database semantic index migration (0007) not yet applied; using lexical fallback."
      : embeddingNotice,
    conflictDetected,
  };
}

// Only use fixed topic aliases in PostgREST filters, never raw user text.
const topics = [
  ["colour","color","rang","रंग","रङ्ग"],
  ["email","emails","mail","ईमेल"],
  ["language","bhasha","भाषा"],
  ["food","khana","खाना"],
  ["city","shahar","shehar","शहर"],
];
export function recallAliases(query:string) {
  const terms = new Set(extractTerms(query));
  return topics.filter(group=>group.some(word=>terms.has(word))).flat();
}
