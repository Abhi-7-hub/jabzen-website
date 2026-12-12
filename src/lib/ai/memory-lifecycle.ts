import type { SupabaseClient } from "@supabase/supabase-js";
import {
  computeMemoryContentHash,
  generateEmbedding,
  type EmbeddingIndexStatus,
} from "@/lib/ai/embeddings";
import { inspectSensitiveMemoryContent } from "@/lib/ai/embeddings/credential-guard";
import { searchWorkspaceMemories } from "@/lib/ai/memory-retrieval";
import { recordAuditEvent, resolveLearningConsent } from "@/lib/auth/guards";
import type {
  ConfirmationStatus,
  DbMemoryProposal,
  DbMemoryRecord,
  PersistentMemoryCategory,
  RetentionPolicy,
  VisibilityScope,
} from "@/types/database";

export const MEMORY_COLUMNS_PHASE4 =
  "id, workspace_id, owner_id, category, title, content, source, confidence, confirmation_status, visibility, retention_policy, created_at, updated_at";

export const MEMORY_COLUMNS_PHASE6 =
  `${MEMORY_COLUMNS_PHASE4}, importance, embedding_status, embedding_provider, embedding_model, embedding_dimension, embedding_error, source_conversation_id, last_retrieved_at, retrieval_count`;

const BASE_VALID_CATEGORIES = new Set([
  "personal",
  "professional",
  "preference",
  "conversation",
  "project",
  "task",
  "goal",
  "routine",
  "relationship",
  "decision",
  "feedback",
  "confirmed_fact",
  "unconfirmed_info",
]);

function isMissingPhase6SchemaError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return ["42703", "42P01", "PGRST204", "PGRST205", "22P02"].includes(err.code ?? "");
}

function mapCategoryFallback(cat: PersistentMemoryCategory): PersistentMemoryCategory {
  if (BASE_VALID_CATEGORIES.has(cat)) return cat;
  if (cat === "communication" || cat === "behavioural") return "preference";
  if (cat === "workflow" || cat === "team") return "professional";
  return "professional";
}

function buildShortTitle(content: string, fallback = "User Memory"): string {
  const cleaned = content.trim().replace(/\s+/g, " ");
  if (!cleaned) return fallback;
  const words = cleaned.split(" ").slice(0, 7).join(" ");
  return words.length <= 72 ? words : `${words.slice(0, 69)}...`;
}

function escapeLikePattern(raw: string): string {
  return raw.replace(/[%_\\]/g, "\\$&");
}

export async function listWorkspaceMemoriesSafe(input: {
  supabase: SupabaseClient;
  workspaceId: string;
  category?: string | null;
  searchQuery?: string | null;
  limit?: number;
}): Promise<{ memories: DbMemoryRecord[]; error: string | null }> {
  const { supabase, workspaceId, category = null, searchQuery = null, limit = 100 } = input;
  const trimmedSearch = searchQuery?.trim() || "";
  const escapedSearch = trimmedSearch ? escapeLikePattern(trimmedSearch) : "";

  let q = supabase
    .from("memory_records")
    .select(MEMORY_COLUMNS_PHASE6)
    .eq("workspace_id", workspaceId)
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (category) q = q.eq("category", category);
  if (escapedSearch) {
    q = q.or(`title.ilike.%${escapedSearch}%,content.ilike.%${escapedSearch}%`);
  }

  const res = await q;
  if (!res.error) {
    return { memories: (res.data ?? []) as DbMemoryRecord[], error: null };
  }

  if (isMissingPhase6SchemaError(res.error)) {
    let q4 = supabase
      .from("memory_records")
      .select(MEMORY_COLUMNS_PHASE4)
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (category) q4 = q4.eq("category", mapCategoryFallback(category as PersistentMemoryCategory));
    if (escapedSearch) {
      q4 = q4.or(`title.ilike.%${escapedSearch}%,content.ilike.%${escapedSearch}%`);
    }

    const res4 = await q4;
    if (!res4.error) {
      return { memories: (res4.data ?? []) as DbMemoryRecord[], error: null };
    }
  }

  return { memories: [], error: "Failed to load workspace memories." };
}

export interface CreateMemoryResult {
  ok: boolean;
  status: number;
  memory?: DbMemoryRecord;
  duplicate?: boolean;
  blocked?: boolean;
  error?: string;
}

export async function createMemoryWithEmbedding(input: {
  supabase: SupabaseClient;
  userId: string;
  workspaceId: string;
  category: PersistentMemoryCategory;
  title: string;
  content: string;
  source: string;
  confirmationStatus: ConfirmationStatus;
  visibility: VisibilityScope;
  retentionPolicy: RetentionPolicy;
  importance?: number;
  sourceConversationId?: string | null;
}): Promise<CreateMemoryResult> {
  const guard = inspectSensitiveMemoryContent(`${input.title}\n${input.content}`);
  if (!guard.safe) {
    return {
      ok: false,
      status: 400,
      blocked: true,
      error: guard.reason || "Sensitive credentials cannot be saved to long-term memory.",
    };
  }

  const contentHash = computeMemoryContentHash(input.title, input.content);

  // Deduplication check inside the same workspace & non-rejected records
  const existingCheck = await input.supabase
    .from("memory_records")
    .select(MEMORY_COLUMNS_PHASE6)
    .eq("workspace_id", input.workspaceId)
    .eq("content_hash", contentHash)
    .neq("confirmation_status", "rejected")
    .maybeSingle();

  if (!existingCheck.error && existingCheck.data) {
    return {
      ok: true,
      status: 200,
      duplicate: true,
      memory: existingCheck.data as DbMemoryRecord,
    };
  }

  if (existingCheck.error && isMissingPhase6SchemaError(existingCheck.error)) {
    const existingPhase4 = await input.supabase
      .from("memory_records")
      .select(MEMORY_COLUMNS_PHASE4)
      .eq("workspace_id", input.workspaceId)
      .eq("title", input.title.trim())
      .eq("content", input.content.trim())
      .neq("confirmation_status", "rejected")
      .maybeSingle();

    if (!existingPhase4.error && existingPhase4.data) {
      return {
        ok: true,
        status: 200,
        duplicate: true,
        memory: existingPhase4.data as DbMemoryRecord,
      };
    }
  }

  const embedResult = await generateEmbedding({
    text: `${input.title.trim()}: ${input.content.trim()}`,
    taskType: "document",
    rateLimitKey: `user:${input.userId}`,
  });

  const embeddingStatus: EmbeddingIndexStatus = embedResult.ok
    ? "indexed"
    : embedResult.status;

  const confirmedAt =
    input.confirmationStatus === "confirmed" ? new Date().toISOString() : null;

  const phase6Payload: Record<string, unknown> = {
    owner_id: input.userId,
    workspace_id: input.workspaceId,
    category: input.category,
    title: input.title.trim(),
    content: input.content.trim(),
    source: input.source.trim(),
    confidence: input.confirmationStatus === "confirmed" ? 1.0 : 0.75,
    confirmation_status: input.confirmationStatus,
    visibility: input.visibility,
    retention_policy: input.retentionPolicy,
    importance: input.importance ?? 3,
    source_conversation_id: input.sourceConversationId ?? null,
    confirmed_by: confirmedAt ? input.userId : null,
    confirmed_at: confirmedAt,
    content_hash: contentHash,
    embedding_status: embeddingStatus,
    embedding_provider: embedResult.provider,
    embedding_model: embedResult.model,
    embedding_dimension: embedResult.ok ? embedResult.dimension : null,
    embedding_error: embedResult.ok ? null : embedResult.message.slice(0, 220),
    embedding: embedResult.ok ? embedResult.vectorLiteral : null,
  };

  let created: DbMemoryRecord | null = null;
  const insertRes = await input.supabase
    .from("memory_records")
    .insert(phase6Payload)
    .select(MEMORY_COLUMNS_PHASE6)
    .single();

  if (!insertRes.error && insertRes.data) {
    created = insertRes.data as DbMemoryRecord;
  } else if (isMissingPhase6SchemaError(insertRes.error)) {
    const phase4Payload = {
      owner_id: input.userId,
      workspace_id: input.workspaceId,
      category: mapCategoryFallback(input.category),
      title: input.title.trim(),
      content: input.content.trim(),
      source: input.source.trim(),
      confidence: input.confirmationStatus === "confirmed" ? 1.0 : 0.75,
      confirmation_status: input.confirmationStatus,
      visibility: input.visibility,
      retention_policy: input.retentionPolicy,
      confirmed_by: confirmedAt ? input.userId : null,
      confirmed_at: confirmedAt,
      embedding: embedResult.ok ? embedResult.vectorLiteral : null,
    };

    const insertRes4 = await input.supabase
      .from("memory_records")
      .insert(phase4Payload)
      .select(MEMORY_COLUMNS_PHASE4)
      .single();

    if (!insertRes4.error && insertRes4.data) {
      created = insertRes4.data as DbMemoryRecord;
    }
  }

  if (!created) {
    return { ok: false, status: 500, error: "Unable to save memory record." };
  }

  await recordAuditEvent(input.supabase, {
    userId: input.userId,
    workspaceId: input.workspaceId,
    action: "memory.created",
    resourceType: "memory_record",
    resourceId: created.id,
    metadata: {
      category: created.category,
      confirmation_status: created.confirmation_status,
      visibility: created.visibility,
      embedding_status: created.embedding_status ?? embeddingStatus,
    },
  });

  return { ok: true, status: 201, memory: created };
}

export async function updateMemoryWithReembed(input: {
  supabase: SupabaseClient;
  userId: string;
  workspaceId: string;
  id: string;
  category?: PersistentMemoryCategory;
  title?: string;
  content?: string;
  confirmationStatus?: ConfirmationStatus;
  visibility?: VisibilityScope;
  retentionPolicy?: RetentionPolicy;
  importance?: number;
}): Promise<CreateMemoryResult> {
  const existingRes = await input.supabase
    .from("memory_records")
    .select(MEMORY_COLUMNS_PHASE6)
    .eq("id", input.id)
    .eq("workspace_id", input.workspaceId)
    .eq("owner_id", input.userId)
    .maybeSingle();

  let current: DbMemoryRecord | null = (existingRes.data as DbMemoryRecord | null) ?? null;
  let phase6Available = !existingRes.error;

  if (existingRes.error && isMissingPhase6SchemaError(existingRes.error)) {
    phase6Available = false;
    const fallbackRes = await input.supabase
      .from("memory_records")
      .select(MEMORY_COLUMNS_PHASE4)
      .eq("id", input.id)
      .eq("workspace_id", input.workspaceId)
      .eq("owner_id", input.userId)
      .maybeSingle();
    current = (fallbackRes.data as DbMemoryRecord | null) ?? null;
  }

  if (!current) {
    return { ok: false, status: 404, error: "Memory record not found or forbidden." };
  }

  const nextTitle = (input.title ?? current.title).trim();
  const nextContent = (input.content ?? current.content).trim();
  const guard = inspectSensitiveMemoryContent(`${nextTitle}\n${nextContent}`);
  if (!guard.safe) {
    return {
      ok: false,
      status: 400,
      blocked: true,
      error: guard.reason || "Sensitive credentials cannot be saved to long-term memory.",
    };
  }

  const updates: Record<string, unknown> = {};
  if (input.title !== undefined) updates.title = nextTitle;
  if (input.content !== undefined) updates.content = nextContent;
  if (input.category !== undefined) {
    updates.category = phase6Available
      ? input.category
      : mapCategoryFallback(input.category);
  }
  if (input.visibility !== undefined) updates.visibility = input.visibility;
  if (input.retentionPolicy !== undefined) updates.retention_policy = input.retentionPolicy;
  if (phase6Available && input.importance !== undefined) updates.importance = input.importance;
  if (input.confirmationStatus !== undefined) {
    updates.confirmation_status = input.confirmationStatus;
    if (input.confirmationStatus === "confirmed") {
      updates.confirmed_by = input.userId;
      updates.confirmed_at = new Date().toISOString();
    }
  }

  const prevHash = computeMemoryContentHash(current.title, current.content);
  const nextHash = computeMemoryContentHash(nextTitle, nextContent);
  const textChanged = prevHash !== nextHash;

  if (textChanged) {
    const emb = await generateEmbedding({
      text: `${nextTitle}: ${nextContent}`,
      taskType: "document",
      rateLimitKey: `user:${input.userId}`,
    });
    if (emb.ok) {
      updates.embedding = emb.vectorLiteral;
    }
    if (phase6Available) {
      updates.content_hash = nextHash;
      updates.embedding_status = emb.ok ? "indexed" : emb.status;
      updates.embedding_provider = emb.provider;
      updates.embedding_model = emb.model;
      updates.embedding_dimension = emb.ok ? emb.dimension : null;
      updates.embedding_error = emb.ok ? null : emb.message.slice(0, 220);
    }
  }

  if (Object.keys(updates).length === 0) {
    return { ok: false, status: 400, error: "No updatable fields supplied." };
  }

  const updateRes = await input.supabase
    .from("memory_records")
    .update(updates)
    .eq("id", input.id)
    .eq("workspace_id", input.workspaceId)
    .eq("owner_id", input.userId)
    .select(phase6Available ? MEMORY_COLUMNS_PHASE6 : MEMORY_COLUMNS_PHASE4)
    .maybeSingle();

  if (updateRes.error || !updateRes.data) {
    return { ok: false, status: 500, error: "Unable to update memory record." };
  }

  await recordAuditEvent(input.supabase, {
    userId: input.userId,
    workspaceId: input.workspaceId,
    action: "memory.updated",
    resourceType: "memory_record",
    resourceId: input.id,
    metadata: { reembedded: textChanged },
  });

  return { ok: true, status: 200, memory: updateRes.data as unknown as DbMemoryRecord };
}

export interface ConversationalMemoryEvent {
  action: "saved" | "duplicate" | "deleted" | "proposed" | "blocked" | "needs_clarification";
  summary: string;
  memory?: DbMemoryRecord;
  proposal?: DbMemoryProposal;
  deletedId?: string;
}

export interface ExplicitMemoryIntent {
  type: "remember" | "forget" | "proposal_candidate" | "none";
  extractedContent: string;
  category: PersistentMemoryCategory;
  title: string;
  rationale?: string;
}

export function inferMemoryCategoryFromText(text: string): PersistentMemoryCategory {
  const lower = text.toLowerCase();
  if (/(caption|tone|style|hinglish|hindi|english|phrase|reply|write|format)/.test(lower)) {
    return "communication";
  }
  if (/(prefer|pasand|dislike|don't like|avoid|never use)/.test(lower)) {
    return "preference";
  }
  if (/(workflow|process|sop|approval|checklist|steps)/.test(lower)) {
    return "workflow";
  }
  if (/(team|role|responsibility|assign|owner|franchise|igpl|manager)/.test(lower)) {
    return "team";
  }
  if (/(decided|decision|finalize|approved|agreed)/.test(lower)) {
    return "decision";
  }
  if (/(goal|target|milestone|okr|priority)/.test(lower)) {
    return "goal";
  }
  if (/(project|campaign|launch|website|sprint)/.test(lower)) {
    return "project";
  }
  return "confirmed_fact";
}

export function detectConversationalMemoryIntent(message: string): ExplicitMemoryIntent {
  const trimmed = message.trim();
  if (!trimmed || trimmed.length > 800) {
    return { type: "none", extractedContent: "", category: "confirmed_fact", title: "" };
  }

  // Explicit forget command
  const forgetMatch = trimmed.match(
    /^(?:please\s+)?(?:forget|remove|delete)\s+(?:my\s+|that\s+|the\s+)?(?:saved\s+)?(?:memory\s+(?:about\s+)?|preference\s+(?:about\s+)?|rule\s+(?:about\s+)?)?(.{4,260})$/i
  );
  if (forgetMatch) {
    const target = forgetMatch[1].trim().replace(/[.!?]+$/, "");
    if (!/\b(conversation|history|chat|all messages)\b/i.test(target)) {
      return {
        type: "forget",
        extractedContent: target,
        category: inferMemoryCategoryFromText(target),
        title: buildShortTitle(target, "Forget target"),
      };
    }
  }

  // Explicit Hinglish forget
  const hiForget = trimmed.match(/^(?:meri|mera|yeh)\s+(.{4,220})\s+(?:ko\s+)?bhool\s+jao[.!?]*$/i);
  if (hiForget) {
    const target = hiForget[1].trim();
    return {
      type: "forget",
      extractedContent: target,
      category: inferMemoryCategoryFromText(target),
      title: buildShortTitle(target, "Forget target"),
    };
  }

  // Explicit English remember command (avoid misclassifying imperative reminders like "Remember to call...")
  const rememberMatch = trimmed.match(
    /^(?:please\s+)?(?:remember|save\s+(?:this|that)|keep\s+in\s+mind|note\s+that)\s*(?:that|:|-)?\s+(.{6,500})$/i
  );
  if (rememberMatch) {
    const content = rememberMatch[1].trim();
    const isTaskReminder =
      /^(?:to\s+(?:call|send|email|check|buy|pay|attend|submit|update|reply|meet|finish|review)\b)/i.test(
        content
      );
    if (!isTaskReminder) {
      const category = inferMemoryCategoryFromText(content);
      return {
        type: "remember",
        extractedContent: content,
        category,
        title: buildShortTitle(content),
      };
    }
  }

  // Explicit Hinglish remember command
  const hiRemember = trimmed.match(
    /(?:yaad\s+rakhna|yaad\s+rakho|save\s+kar\s+lo|note\s+kar\s+lo)\s*(?:ki|ke|:)?\s*(.{6,500})$/i
  );
  if (hiRemember) {
    const content = hiRemember[1].trim();
    const category = inferMemoryCategoryFromText(content);
    return {
      type: "remember",
      extractedContent: content,
      category,
      title: buildShortTitle(content),
    };
  }

  // Lightweight preference / workflow / decision observation -> proposal ONLY (never auto-saved permanently)
  if (
    trimmed.length >= 18 &&
    trimmed.length <= 280 &&
    !trimmed.endsWith("?") &&
    /\b(?:i\s+(?:always|usually|prefer)|we\s+(?:always|usually)|our\s+(?:approval|workflow|process|team)\s+(?:is|requires)|hamesha|hum\s+(?:usually|always)|mujhe\s+.*pasand)\b/i.test(
      trimmed
    )
  ) {
    const category = inferMemoryCategoryFromText(trimmed);
    return {
      type: "proposal_candidate",
      extractedContent: trimmed,
      category,
      title: buildShortTitle(trimmed, "Suggested preference"),
      rationale: "Detected a stable preference or workflow pattern for optional user approval.",
    };
  }

  return { type: "none", extractedContent: "", category: "confirmed_fact", title: "" };
}

export async function handleConversationalMemoryAction(input: {
  supabase: SupabaseClient;
  userId: string;
  workspaceId: string;
  conversationId: string;
  message: string;
}): Promise<{
  event: ConversationalMemoryEvent | null;
  systemFactNote: string | null;
}> {
  const intent = detectConversationalMemoryIntent(input.message);
  if (intent.type === "none") {
    return { event: null, systemFactNote: null };
  }

  // Check workspace-scoped consent first, falling back cleanly to global user consent
  const learningAllowed = await resolveLearningConsent(input.supabase, {
    userId: input.userId,
    workspaceId: input.workspaceId,
    scopes: [
      "memory_learning",
      "memory_personal",
      "memory_professional",
    ],
  });

  if (intent.type === "remember") {
    const guard = inspectSensitiveMemoryContent(intent.extractedContent);
    if (!guard.safe) {
      return {
        event: {
          action: "blocked",
          summary: guard.reason || "Blocked sensitive credential from memory.",
        },
        systemFactNote:
          `<memory_action_result status="blocked" reason="${guard.reason || "Sensitive credential detected"}">Nothing was saved to memory. Politely inform the user that passwords, API keys, and tokens must never be stored in long-term memory.</memory_action_result>`,
      };
    }

    const res = await createMemoryWithEmbedding({
      supabase: input.supabase,
      userId: input.userId,
      workspaceId: input.workspaceId,
      category: intent.category,
      title: intent.title,
      content: intent.extractedContent,
      source: "User Conversation",
      confirmationStatus: "confirmed",
      visibility: "private",
      retentionPolicy: "persistent",
      importance: 4,
      sourceConversationId: input.conversationId,
    });

    if (!res.ok || !res.memory) {
      return {
        event: {
          action: "blocked",
          summary: res.error || "Memory could not be saved.",
        },
        systemFactNote:
          `<memory_action_result status="failed">Database save failed. Do NOT claim the memory was saved; honestly explain storage failed and ask the user to retry.</memory_action_result>`,
      };
    }

    const action = res.duplicate ? "duplicate" : "saved";
    return {
      event: {
        action,
        summary: res.duplicate
          ? `Already remembered: "${res.memory.title}"`
          : `Saved to memory (${res.memory.embedding_status ?? "indexed"}): "${res.memory.title}"`,
        memory: res.memory,
      },
      systemFactNote: `<memory_action_result status="${action}" id="${res.memory.id}" category="${res.memory.category}" embedding_status="${res.memory.embedding_status ?? "pending"}">Database verified: this user-confirmed memory is now stored in the active workspace (${res.memory.title}).</memory_action_result>`,
    };
  }

  if (intent.type === "forget") {
    const search = await searchWorkspaceMemories({
      supabase: input.supabase,
      userId: input.userId,
      workspaceId: input.workspaceId,
      query: intent.extractedContent,
      matchCount: 5,
      minSimilarity: 0.45,
      markRetrieved: false,
    });

    const ownedCandidates = search.memories.filter((m) => m.owner_id === input.userId);
    if (ownedCandidates.length === 0) {
      return {
        event: {
          action: "needs_clarification",
          summary: "No matching memory found to delete in this workspace.",
        },
        systemFactNote:
          `<memory_action_result status="not_found">No matching saved memory was found in this workspace to delete. Tell the user honestly and invite them to check or delete directly in the AI Memory panel.</memory_action_result>`,
      };
    }

    const top = ownedCandidates[0];
    const second = ownedCandidates[1];
    const clearWinner =
      ownedCandidates.length === 1 ||
      top.combined_score - (second?.combined_score ?? 0) >= 0.14 ||
      top.lexical_score > (second?.lexical_score ?? 0) * 1.4;

    if (!clearWinner) {
      return {
        event: {
          action: "needs_clarification",
          summary: `Multiple memories matched "${intent.extractedContent}". Please clarify or delete in AI Memory.`,
        },
        systemFactNote:
          `<memory_action_result status="ambiguous">Multiple saved memories matched ("${top.title}" and "${second?.title}"). Nothing was deleted automatically; ask the user which one to delete or suggest the AI Memory panel.</memory_action_result>`,
      };
    }

    const { data: deleted, error: delErr } = await input.supabase
      .from("memory_records")
      .delete()
      .eq("id", top.id)
      .eq("workspace_id", input.workspaceId)
      .eq("owner_id", input.userId)
      .select("id")
      .maybeSingle();

    if (delErr || !deleted) {
      return {
        event: {
          action: "blocked",
          summary: "Failed to delete matching memory.",
        },
        systemFactNote:
          `<memory_action_result status="failed">Deletion failed in database. Tell the user honestly it could not be removed.</memory_action_result>`,
      };
    }

    await recordAuditEvent(input.supabase, {
      userId: input.userId,
      workspaceId: input.workspaceId,
      action: "memory.deleted",
      resourceType: "memory_record",
      resourceId: deleted.id,
      metadata: { via: "conversation_forget_command" },
    });

    return {
      event: {
        action: "deleted",
        summary: `Deleted memory: "${top.title}"`,
        deletedId: deleted.id,
      },
      systemFactNote:
        `<memory_action_result status="deleted" id="${deleted.id}" title="${top.title}">Verified deleted: memory "${top.title}" and its embedding were removed from long-term retrieval. Note clearly to the user that deleting a long-term memory does not delete the original conversation history.</memory_action_result>`,
    };
  }

  // Lightweight consent-gated proposal candidate
  if (!learningAllowed) {
    return { event: null, systemFactNote: null };
  }

  const guard = inspectSensitiveMemoryContent(intent.extractedContent);
  if (!guard.safe) {
    return { event: null, systemFactNote: null };
  }

  // Avoid proposing if pending proposal or memory already covers similar content (escape LIKE wildcards)
  const escapedSnippet = escapeLikePattern(intent.extractedContent.slice(0, 40));
  const { data: existingProposal } = await input.supabase
    .from("memory_proposals")
    .select("id")
    .eq("workspace_id", input.workspaceId)
    .eq("user_id", input.userId)
    .eq("status", "pending")
    .ilike("content", `%${escapedSnippet}%`)
    .maybeSingle();

  if (existingProposal) {
    return { event: null, systemFactNote: null };
  }

  const { data: insertedProposal, error: propErr } = await input.supabase
    .from("memory_proposals")
    .insert({
      workspace_id: input.workspaceId,
      user_id: input.userId,
      source_conversation_id: input.conversationId,
      category: intent.category,
      title: intent.title,
      content: intent.extractedContent,
      rationale: intent.rationale ?? null,
      importance: 3,
      confidence: 0.78,
      status: "pending",
    })
    .select("*")
    .single();

  if (propErr || !insertedProposal) {
    // Gracefully skip before migration 0007 is applied
    return { event: null, systemFactNote: null };
  }

  return {
    event: {
      action: "proposed",
      summary: `Suggested memory for review: "${insertedProposal.title}"`,
      proposal: insertedProposal as DbMemoryProposal,
    },
    systemFactNote:
      `<memory_action_result status="proposed" title="${insertedProposal.title}">A lightweight memory suggestion was queued for the user's explicit approval (not saved permanently yet). Only briefly mention they can approve it if natural, or stay focused on answering their message.</memory_action_result>`,
  };
}
