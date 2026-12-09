import { NextResponse } from "next/server";
import {
  recordAuditEvent,
  requireAuthenticatedContext,
  requireWorkspaceMembership,
} from "@/lib/auth/guards";
import { UuidSchema } from "@/lib/validation/phase4";
import { CreateConversationSchema } from "@/lib/validation/phase5";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const parsedWsId = UuidSchema.safeParse(searchParams.get("workspaceId"));
  if (!parsedWsId.success) {
    return NextResponse.json(
      { error: "Valid workspaceId query parameter is required." },
      { status: 400 }
    );
  }

  const membership = await requireWorkspaceMembership(
    auth.supabase,
    auth.user.id,
    parsedWsId.data
  );
  if (!membership.ok) return membership.response;

  const searchRaw = (searchParams.get("q") || "").trim().slice(0, 80);

  let query = auth.supabase
    .from("conversations")
    .select("id, workspace_id, user_id, title, language_mode, created_at, updated_at")
    .eq("workspace_id", parsedWsId.data)
    .eq("user_id", auth.user.id)
    .order("updated_at", { ascending: false })
    .limit(50);

  if (searchRaw) {
    const escaped = searchRaw.replace(/[%_\\]/g, "\\$&");
    query = query.ilike("title", `%${escaped}%`);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Unable to load workspace conversations." },
      { status: 500 }
    );
  }

  return NextResponse.json({ conversations: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CreateConversationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid conversation payload." },
      { status: 400 }
    );
  }

  const membership = await requireWorkspaceMembership(
    auth.supabase,
    auth.user.id,
    parsed.data.workspaceId
  );
  if (!membership.ok) return membership.response;

  const { data, error } = await auth.supabase
    .from("conversations")
    .insert({
      workspace_id: parsed.data.workspaceId,
      user_id: auth.user.id,
      title: parsed.data.title || "New Conversation",
      language_mode: parsed.data.languageMode,
    })
    .select("id, workspace_id, user_id, title, language_mode, created_at, updated_at")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Unable to create conversation." }, { status: 500 });
  }

  await recordAuditEvent(auth.supabase, {
    userId: auth.user.id,
    workspaceId: parsed.data.workspaceId,
    action: "conversation.created",
    resourceType: "conversation",
    resourceId: data.id,
  });

  return NextResponse.json({ conversation: data }, { status: 201 });
}
