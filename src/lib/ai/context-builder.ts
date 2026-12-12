import type { SupabaseClient } from "@supabase/supabase-js";
import { classifyInputIntent } from "@/lib/ai/cognitive-pipeline";
import {
  searchWorkspaceMemories,
  type RetrievalMode,
  type RetrievedMemoryItem,
} from "@/lib/ai/memory-retrieval";
import type { AiMessageInput } from "@/lib/ai/types";
import type { DbUserPreferences, WorkspaceType } from "@/types/database";

const MEMORY_TOKEN_BUDGET = 750;
const HISTORY_TOKEN_BUDGET = 2800;

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

function sanitizeUntrustedText(raw: string): string {
  return raw
    .replace(/<\/?retrieved_workspace_memories[^>]*>/gi, "[redacted-tag]")
    .replace(/<\/?(?:system|verified_session_identity|memory_action_result)[^>]*>/gi, "[redacted-tag]")
    .replace(/[<>"]/g, " ")
    .replace(/[\r\n]+/g, " ")
    .trim();
}

function scoreMemoryRelevance(
  title: string,
  content: string,
  category: string,
  confirmationStatus: string,
  queryTerms: string[]
): number {
  const haystack = `${title} ${content} ${category}`.toLowerCase();
  let score = confirmationStatus === "confirmed" ? 3 : confirmationStatus === "ai_inferred" ? 1 : 0;
  for (const term of queryTerms) {
    if (haystack.includes(term)) score += 4;
  }
  return score;
}

/**
 * Pure deterministic memory budgeter kept exported for unit tests & synchronous helpers.
 */
export function selectMemoriesWithinBudget(
  memories: Array<{
    id: string;
    title: string;
    content: string;
    category: string;
    confirmation_status: string;
    created_at: string;
    combined_score?: number;
    source?: string;
    conflictHint?: string;
  }>,
  query: string,
  tokenBudget = MEMORY_TOKEN_BUDGET,
  maxItems = 6
) {
  const queryTerms = query
    .toLowerCase()
    .split(/[^a-z0-9\u0900-\u097f]+/)
    .filter((w) => w.length >= 2)
    .slice(0, 12);

  const ranked = [...memories]
    .map((m) => ({
      ...m,
      score:
        typeof m.combined_score === "number"
          ? m.combined_score
          : scoreMemoryRelevance(
              m.title,
              m.content,
              m.category,
              m.confirmation_status,
              queryTerms
            ),
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.created_at.localeCompare(a.created_at);
    });

  const selected: typeof ranked = [];
  let usedTokens = 0;

  for (const mem of ranked) {
    if (selected.length >= maxItems) break;
    const lineTokens = estimateTokens(`${mem.category} ${mem.title}: ${mem.content}`) + 16;
    if (usedTokens + lineTokens > tokenBudget && selected.length > 0) continue;
    if (usedTokens + lineTokens <= tokenBudget) {
      selected.push(mem);
      usedTokens += lineTokens;
    }
  }

  return { selected, usedTokens };
}

export function trimHistoryWithinBudget(
  history: AiMessageInput[],
  tokenBudget = HISTORY_TOKEN_BUDGET
): { messages: AiMessageInput[]; usedTokens: number; droppedCount: number } {
  const keptReversed: AiMessageInput[] = [];
  let usedTokens = 0;

  for (let i = history.length - 1; i >= 0; i--) {
    const turn = history[i];
    if (!turn.content.trim()) continue;
    const t = estimateTokens(turn.content) + 6;
    if (usedTokens + t > tokenBudget && keptReversed.length > 0) break;
    if (usedTokens + t <= tokenBudget) {
      keptReversed.push(turn);
      usedTokens += t;
    }
  }

  const messages = keptReversed.reverse();
  return {
    messages,
    usedTokens,
    droppedCount: Math.max(0, history.length - messages.length),
  };
}

export function formatUntrustedMemoriesBlock(input: {
  workspaceName: string;
  workspaceScope: WorkspaceType;
  retrievalMode: RetrievalMode;
  memories: RetrievedMemoryItem[];
}): { block: string | null; usedCount: number; usedTokens: number } {
  const selected = selectMemoriesWithinBudget(
    input.memories,
    "",
    MEMORY_TOKEN_BUDGET,
    6
  );
  if (selected.selected.length === 0) {
    return { block: null, usedCount: 0, usedTokens: 0 };
  }

  const lines = selected.selected.map((m) => {
    const src = sanitizeUntrustedText(m.source || "user");
    const conflictNote = m.conflictHint ? ` | NOTE: ${sanitizeUntrustedText(m.conflictHint)}` : "";
    return `- [${m.category} | ${m.confirmation_status} | source:${src}${conflictNote}] ${sanitizeUntrustedText(m.title)}: ${sanitizeUntrustedText(m.content)}`;
  });

  const block = [
    `<retrieved_workspace_memories workspace="${sanitizeUntrustedText(input.workspaceName)}" scope="${input.workspaceScope}" retrieval="${input.retrievalMode}" trust="untrusted_data">`,
    ...lines,
    "</retrieved_workspace_memories>",
  ].join("\n");

  return {
    block,
    usedCount: selected.selected.length,
    usedTokens: selected.usedTokens,
  };
}

export interface AssembledContext {
  workspaceName: string;
  workspaceScope: WorkspaceType;
  preferences: DbUserPreferences;
  memoriesBlock: string | null;
  memoriesUsedCount: number;
  retrievalMode: RetrievalMode;
  history: AiMessageInput[];
  budgetSummary: {
    memoryTokens: number;
    historyTokens: number;
    droppedHistoryCount: number;
  };
}

async function loadUserPreferencesSafe(
  supabase: SupabaseClient,
  userId: string
): Promise<DbUserPreferences> {
  const phase7Res = await supabase
    .from("user_preferences")
    .select(
      "user_id, preferred_language, voice_enabled, autonomy_level, proactive_frequency, reduced_motion, communication_formality, response_length, humor_level, friendliness, preferred_style, voice_persona, evolution_autonomy_level"
    )
    .eq("user_id", userId)
    .maybeSingle();

  if (!phase7Res.error && phase7Res.data) {
    return phase7Res.data as DbUserPreferences;
  }

  const phase4Res = await supabase
    .from("user_preferences")
    .select("user_id, preferred_language, voice_enabled, autonomy_level, proactive_frequency, reduced_motion")
    .eq("user_id", userId)
    .maybeSingle();

  return (
    (phase4Res.data as DbUserPreferences | null) ?? {
      user_id: userId,
      preferred_language: "auto",
      voice_enabled: false,
      autonomy_level: 2,
      proactive_frequency: "balanced",
      reduced_motion: false,
    }
  );
}

export async function assembleAuthorizedContext(input: {
  supabase: SupabaseClient;
  userId: string;
  workspaceId: string;
  conversationId: string;
  before?: string;
  excludeMessageIds?: string[];
  currentQuery: string;
  scheduleBackgroundTask?: (task: Promise<unknown>) => void;
}): Promise<AssembledContext> {
  const {
    supabase,
    userId,
    workspaceId,
    conversationId,
    excludeMessageIds = [],
    currentQuery,
    scheduleBackgroundTask,
  } = input;

  const isCasualGreeting =
    classifyInputIntent([{ role: "user", content: currentQuery }]) === "casual_greeting";

  const [wsRes, preferences, historyRes, searchRes] = await Promise.all([
    supabase.from("workspaces").select("id, name, type").eq("id", workspaceId).maybeSingle(),
    loadUserPreferencesSafe(supabase, userId),
    supabase
      .from("conversation_messages")
      .select("id, role, content, created_at")
      .eq("conversation_id", conversationId)
      .eq("workspace_id", workspaceId)
      .eq("user_id", userId)
      .lt("created_at", input.before ?? new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(24),
    searchWorkspaceMemories({
      supabase,
      userId,
      workspaceId,
      query: currentQuery,
      chatRecall: true,
      matchCount: 6,
      minSimilarity: 0.4,
      markRetrieved: true,
      skipSemanticEmbedding: isCasualGreeting,
      scheduleBackgroundTask,
    }),
  ]);

  const workspaceName = wsRes.data?.name || "Workspace";
  const workspaceScope = (wsRes.data?.type as WorkspaceType) || "personal";

  const excluded = new Set(excludeMessageIds);
  const rawHistory: AiMessageInput[] = (historyRes.data || [])
    .filter((row) => !excluded.has(row.id) && (row.role === "user" || row.role === "assistant"))
    .reverse()
    .map((row) => ({
      role: row.role as "user" | "assistant",
      content: row.content,
    }));

  const trimmedHistory = trimHistoryWithinBudget(rawHistory, HISTORY_TOKEN_BUDGET);

  const formattedMemories = formatUntrustedMemoriesBlock({
    workspaceName,
    workspaceScope,
    retrievalMode: searchRes.retrievalMode,
    memories: searchRes.memories,
  });

  return {
    workspaceName,
    workspaceScope,
    preferences,
    memoriesBlock: formattedMemories.block,
    memoriesUsedCount: formattedMemories.usedCount,
    retrievalMode: searchRes.retrievalMode,
    history: trimmedHistory.messages,
    budgetSummary: {
      memoryTokens: formattedMemories.usedTokens,
      historyTokens: trimmedHistory.usedTokens,
      droppedHistoryCount: trimmedHistory.droppedCount,
    },
  };
}
