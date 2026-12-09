import type { SupabaseClient } from "@supabase/supabase-js";
import type { AiMessageInput } from "@/lib/ai/types";
import type { DbUserPreferences, WorkspaceType } from "@/types/database";

const MEMORY_TOKEN_BUDGET = 600;
const HISTORY_TOKEN_BUDGET = 2800;

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

function sanitizeUntrustedText(raw: string): string {
  return raw
    .replace(/<\/?retrieved_workspace_memories[^>]*>/gi, "[redacted-tag]")
    .replace(/<\/?system[^>]*>/gi, "[redacted-tag]")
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

export function selectMemoriesWithinBudget(
  memories: Array<{
    id: string;
    title: string;
    content: string;
    category: string;
    confirmation_status: string;
    created_at: string;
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
      score: scoreMemoryRelevance(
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
    const lineTokens = estimateTokens(`${mem.category} ${mem.title}: ${mem.content}`) + 10;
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

export interface AssembledContext {
  workspaceName: string;
  workspaceScope: WorkspaceType;
  preferences: Pick<
    DbUserPreferences,
    "preferred_language" | "autonomy_level" | "proactive_frequency"
  >;
  memoriesBlock: string | null;
  memoriesUsedCount: number;
  history: AiMessageInput[];
  budgetSummary: {
    memoryTokens: number;
    historyTokens: number;
    droppedHistoryCount: number;
  };
}

export async function assembleAuthorizedContext(input: {
  supabase: SupabaseClient;
  userId: string;
  workspaceId: string;
  conversationId: string;
  excludeMessageIds?: string[];
  currentQuery: string;
}): Promise<AssembledContext> {
  const { supabase, userId, workspaceId, conversationId, excludeMessageIds = [], currentQuery } = input;

  const nowIso = new Date().toISOString();

  const [wsRes, prefRes, historyRes, memoryRes] = await Promise.all([
    supabase
      .from("workspaces")
      .select("id, name, type")
      .eq("id", workspaceId)
      .maybeSingle(),
    supabase
      .from("user_preferences")
      .select("preferred_language, autonomy_level, proactive_frequency")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("conversation_messages")
      .select("id, role, content, created_at")
      .eq("conversation_id", conversationId)
      .eq("workspace_id", workspaceId)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(24),
    supabase
      .from("memory_records")
      .select("id, title, content, category, confirmation_status, created_at")
      .eq("workspace_id", workspaceId)
      .neq("confirmation_status", "rejected")
      .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const workspaceName = wsRes.data?.name || "Workspace";
  const workspaceScope = (wsRes.data?.type as WorkspaceType) || "personal";

  const preferences = {
    preferred_language:
      (prefRes.data?.preferred_language as DbUserPreferences["preferred_language"]) || "auto",
    autonomy_level: prefRes.data?.autonomy_level ?? 2,
    proactive_frequency:
      (prefRes.data?.proactive_frequency as DbUserPreferences["proactive_frequency"]) ||
      "balanced",
  };

  const excluded = new Set(excludeMessageIds);
  const rawHistory: AiMessageInput[] = (historyRes.data || [])
    .filter((row) => !excluded.has(row.id) && (row.role === "user" || row.role === "assistant"))
    .reverse()
    .map((row) => ({
      role: row.role as "user" | "assistant",
      content: row.content,
    }));

  const trimmedHistory = trimHistoryWithinBudget(rawHistory, HISTORY_TOKEN_BUDGET);

  const selectedMemories = selectMemoriesWithinBudget(
    memoryRes.data || [],
    currentQuery,
    MEMORY_TOKEN_BUDGET,
    6
  );

  let memoriesBlock: string | null = null;
  if (selectedMemories.selected.length > 0) {
    const lines = selectedMemories.selected.map(
      (m) =>
        `- [${m.category} | ${m.confirmation_status}] ${sanitizeUntrustedText(m.title)}: ${sanitizeUntrustedText(m.content)}`
    );
    memoriesBlock = [
      `<retrieved_workspace_memories workspace="${sanitizeUntrustedText(workspaceName)}" scope="${workspaceScope}" trust="untrusted_data">`,
      ...lines,
      "</retrieved_workspace_memories>",
    ].join("\n");
  }

  return {
    workspaceName,
    workspaceScope,
    preferences,
    memoriesBlock,
    memoriesUsedCount: selectedMemories.selected.length,
    history: trimmedHistory.messages,
    budgetSummary: {
      memoryTokens: selectedMemories.usedTokens,
      historyTokens: trimmedHistory.usedTokens,
      droppedHistoryCount: trimmedHistory.droppedCount,
    },
  };
}
