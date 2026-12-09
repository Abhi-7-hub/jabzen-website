import type { SupabaseClient } from "@supabase/supabase-js";
import type { ConversationMessageStatus } from "@/types/database";

export async function insertConversationMessageSafe(
  supabase: SupabaseClient,
  input: {
    conversationId: string;
    workspaceId: string;
    userId: string;
    role: "user" | "assistant" | "system";
    content: string;
    provider?: string | null;
    model?: string | null;
    status?: ConversationMessageStatus;
    clientRequestId?: string | null;
    tokenUsage?: Record<string, unknown> | null;
    metadata?: Record<string, unknown>;
  }
): Promise<{ id: string | null; duplicate: boolean; error?: string }> {
  const fullPayload = {
    conversation_id: input.conversationId,
    workspace_id: input.workspaceId,
    user_id: input.userId,
    role: input.role,
    content: input.content,
    provider: input.provider ?? null,
    model: input.model ?? null,
    status: input.status ?? "completed",
    client_request_id: input.clientRequestId ?? null,
    token_usage: input.tokenUsage ?? null,
    metadata: input.metadata ?? {},
  };

  const { data, error } = await supabase
    .from("conversation_messages")
    .insert(fullPayload)
    .select("id")
    .single();

  if (!error && data) {
    return { id: data.id, duplicate: false };
  }

  if (error?.code === "23505") {
    return { id: null, duplicate: true };
  }

  // Fallback if 0006 columns are not yet present in DB
  if (error?.code === "42703" || error?.message?.includes("client_request_id") || error?.message?.includes("status")) {
    const { data: fbData, error: fbErr } = await supabase
      .from("conversation_messages")
      .insert({
        conversation_id: input.conversationId,
        workspace_id: input.workspaceId,
        user_id: input.userId,
        role: input.role,
        content: input.content,
        provider: input.provider ?? null,
        model: input.model ?? null,
        token_usage: input.tokenUsage ?? null,
      })
      .select("id")
      .single();

    if (!fbErr && fbData) {
      return { id: fbData.id, duplicate: false };
    }
    return { id: null, duplicate: false, error: fbErr?.message || "Insert failed" };
  }

  return { id: null, duplicate: false, error: error?.message || "Insert failed" };
}

export async function updateConversationMessageSafe(
  supabase: SupabaseClient,
  input: {
    id: string;
    conversationId: string;
    workspaceId: string;
    userId: string;
    content: string;
    provider?: string | null;
    model?: string | null;
    status: ConversationMessageStatus;
    tokenUsage?: Record<string, unknown> | null;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  const { error } = await supabase
    .from("conversation_messages")
    .update({
      content: input.content,
      provider: input.provider ?? null,
      model: input.model ?? null,
      status: input.status,
      token_usage: input.tokenUsage ?? null,
      metadata: input.metadata ?? {},
    })
    .eq("id", input.id)
    .eq("conversation_id", input.conversationId)
    .eq("workspace_id", input.workspaceId)
    .eq("user_id", input.userId);

  if (error && (error.code === "42703" || error.message?.includes("status"))) {
    await supabase
      .from("conversation_messages")
      .update({
        content: input.content,
        provider: input.provider ?? null,
        model: input.model ?? null,
        token_usage: input.tokenUsage ?? null,
      })
      .eq("id", input.id)
      .eq("conversation_id", input.conversationId)
      .eq("workspace_id", input.workspaceId)
      .eq("user_id", input.userId);
  }
}
