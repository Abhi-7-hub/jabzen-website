import type { SupabaseClient } from "@supabase/supabase-js";

export interface TurnClaim {
  conversationId: string;
  conversationTitle: string;
  userMessageId: string;
  assistantMessageId: string;
  isNewConversation: boolean;
  attempt: string;
  replay: boolean;
  before: string;
  text: string;
  prior?: string;
  priorMetadata?: Record<string, unknown>;
}

// An expired attempt must never overwrite a later retry.
export async function finishTurn(
  db: SupabaseClient,
  user: string,
  ws: string,
  claim: TurnClaim,
  status: "completed" | "interrupted" | "error",
  content: string,
  details: {
    provider?: string;
    model?: string;
    usage?: unknown;
    finishReason?: string;
    truncated?: boolean;
    memoriesUsedCount?: number;
    errorCode?: string;
  },
) {
  const restore = Boolean(claim.text && status !== "completed");
  const { provider, model, usage, ...metadata } = details;
  try {
    const { data, error } = await db
      .from("conversation_messages")
      .update(
        restore
          ? {
              status: claim.prior || "interrupted",
              metadata: { ...claim.priorMetadata, retryFailed: true },
            }
          : { status, content, provider, model, token_usage: usage, metadata },
      )
      .eq("id", claim.assistantMessageId)
      .eq("conversation_id", claim.conversationId)
      .eq("workspace_id", ws)
      .eq("user_id", user)
      .eq("role", "assistant")
      .eq("status", "streaming")
      .eq("metadata->>attempt", claim.attempt)
      .select("id")
      .single();
    if (error || !data) return "unconfirmed";
    return restore ? "restored" : "saved";
  } catch {
    return "unconfirmed";
  }
}
