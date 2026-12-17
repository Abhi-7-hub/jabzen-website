import { visibleTurnStatus } from "@/lib/ai/turn-status";
import { NextResponse } from "next/server";
import {
  recordAuditEvent,
  requireAuthenticatedContext,
  requireWorkspaceMembership,
} from "@/lib/auth/guards";
import { UuidSchema } from "@/lib/validation/phase4";
import { UpdateConversationSchema } from "@/lib/validation/phase5";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsedId = UuidSchema.safeParse(id);
  const { searchParams } = new URL(request.url);
  const parsedWsId = UuidSchema.safeParse(searchParams.get("workspaceId"));

  if (!parsedId.success || !parsedWsId.success) {
    return NextResponse.json(
      { error: "Valid conversation id and workspaceId are required." },
      { status: 400 }
    );
  }

  const membership = await requireWorkspaceMembership(
    auth.supabase,
    auth.user.id,
    parsedWsId.data
  );
  if (!membership.ok) return membership.response;

  const { data: conversation, error: convErr } = await auth.supabase
    .from("conversations")
    .select("id, workspace_id, user_id, title, language_mode, created_at, updated_at")
    .eq("id", parsedId.data)
    .eq("workspace_id", parsedWsId.data)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (convErr) {
    return NextResponse.json({ error: "Unable to load conversation." }, { status: 500 });
  }
  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  // Select base columns plus 0006 columns cleanly if present
  const { data: messages, error: msgErr } = await auth.supabase
    .from("conversation_messages")
    .select(
      "id, conversation_id, workspace_id, user_id, role, content, provider, model, token_usage, created_at, status, client_request_id, metadata"
    )
    .eq("conversation_id", parsedId.data)
    .eq("workspace_id", parsedWsId.data)
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(200);

  if (msgErr) {
    // Fallback if 0006 columns are not yet applied remotely
    if (msgErr.code === "42703" || msgErr.message?.includes("status")) {
      const { data: fallbackMsgs, error: fbErr } = await auth.supabase
        .from("conversation_messages")
        .select("id, conversation_id, workspace_id, user_id, role, content, provider, model, token_usage, created_at")
        .eq("conversation_id", parsedId.data)
        .eq("workspace_id", parsedWsId.data)
        .eq("user_id", auth.user.id)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(200);
      if (fbErr) {
        return NextResponse.json({ error: "Unable to load conversation messages." }, { status: 500 });
      }
      return NextResponse.json({ conversation, messages: (fallbackMsgs ?? []).reverse() });
    }
    return NextResponse.json({ error: "Unable to load conversation messages." }, { status: 500 });
  }

  return NextResponse.json({
    conversation,
    messages: (messages ?? []).reverse().map((m) => {
      return { ...m, status: visibleTurnStatus(m.status, m.created_at, m.metadata) };
    }),
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsedId = UuidSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Valid conversation id is required." }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = UpdateConversationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  const membership = await requireWorkspaceMembership(
    auth.supabase,
    auth.user.id,
    parsed.data.workspaceId
  );
  if (!membership.ok) return membership.response;

  const updateFields: Record<string, unknown> = { title: parsed.data.title };
  if (parsed.data.languageMode) {
    updateFields.language_mode = parsed.data.languageMode;
  }

  const { data, error } = await auth.supabase
    .from("conversations")
    .update(updateFields)
    .eq("id", parsedId.data)
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("user_id", auth.user.id)
    .select("id, workspace_id, user_id, title, language_mode, created_at, updated_at")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Unable to rename conversation." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  await recordAuditEvent(auth.supabase, {
    userId: auth.user.id,
    workspaceId: parsed.data.workspaceId,
    action: "conversation.renamed",
    resourceType: "conversation",
    resourceId: data.id,
  });

  return NextResponse.json({ conversation: data });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsedId = UuidSchema.safeParse(id);
  const { searchParams } = new URL(request.url);
  const parsedWsId = UuidSchema.safeParse(searchParams.get("workspaceId"));

  if (!parsedId.success || !parsedWsId.success) {
    return NextResponse.json(
      { error: "Valid conversation id and workspaceId are required." },
      { status: 400 }
    );
  }

  const membership = await requireWorkspaceMembership(
    auth.supabase,
    auth.user.id,
    parsedWsId.data
  );
  if (!membership.ok) return membership.response;

  const { data, error } = await auth.supabase
    .from("conversations")
    .delete()
    .eq("id", parsedId.data)
    .eq("workspace_id", parsedWsId.data)
    .eq("user_id", auth.user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Unable to delete conversation." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  await recordAuditEvent(auth.supabase, {
    userId: auth.user.id,
    workspaceId: parsedWsId.data,
    action: "conversation.deleted",
    resourceType: "conversation",
    resourceId: data.id,
  });

  return NextResponse.json({ deletedId: data.id });
}
