import { NextResponse } from "next/server";
import {
  recordAuditEvent,
  requireAuthenticatedContext,
  requireWorkspaceMembership,
} from "@/lib/auth/guards";
import { recordExperienceEvent } from "@/lib/evolution/experience";
import { UuidSchema } from "@/lib/validation/phase4";
import { CreateExperienceEventSchema } from "@/lib/validation/phase7";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const parsedWs = UuidSchema.safeParse(searchParams.get("workspaceId"));
  if (!parsedWs.success) {
    return NextResponse.json({ error: "Valid workspaceId query parameter is required." }, { status: 400 });
  }

  const membership = await requireWorkspaceMembership(auth.supabase, auth.user.id, parsedWs.data);
  if (!membership.ok) return membership.response;

  const { data, error } = await auth.supabase
    .from("experience_events")
    .select("*")
    .eq("workspace_id", parsedWs.data)
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) {
    if (["42P01", "PGRST205"].includes(error.code ?? "")) {
      return NextResponse.json({ events: [], migrationPending: true });
    }
    return NextResponse.json({ error: "Failed to load experience events." }, { status: 500 });
  }

  return NextResponse.json({ events: data ?? [], migrationPending: false });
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

  const parsed = CreateExperienceEventSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid experience payload." },
      { status: 400 }
    );
  }

  const membership = await requireWorkspaceMembership(
    auth.supabase,
    auth.user.id,
    parsed.data.workspaceId,
    ["owner", "admin", "manager", "member"]
  );
  if (!membership.ok) return membership.response;

  const res = await recordExperienceEvent({
    supabase: auth.supabase,
    userId: auth.user.id,
    workspaceId: parsed.data.workspaceId,
    conversationId: parsed.data.conversationId ?? null,
    messageId: parsed.data.messageId ?? null,
    eventType: parsed.data.eventType,
    outcome: parsed.data.outcome,
    signalSummary: parsed.data.signalSummary,
    suggestedChange: parsed.data.suggestedChange,
    dedupKey: parsed.data.dedupKey,
    retentionPolicy: parsed.data.retentionPolicy,
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: res.error || "Unable to save feedback.", migrationPending: Boolean(res.migrationPending) },
      { status: res.status }
    );
  }

  return NextResponse.json(
    {
      event: res.event,
      duplicate: Boolean(res.duplicate),
      generatedProposal: res.generatedProposal ?? null,
    },
    { status: res.status }
  );
}

export async function DELETE(request: Request) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const parsedId = UuidSchema.safeParse(searchParams.get("id"));
  const parsedWs = UuidSchema.safeParse(searchParams.get("workspaceId"));
  if (!parsedId.success || !parsedWs.success) {
    return NextResponse.json(
      { error: "Valid id and workspaceId query parameters are required." },
      { status: 400 }
    );
  }

  const membership = await requireWorkspaceMembership(
    auth.supabase,
    auth.user.id,
    parsedWs.data,
    ["owner", "admin", "manager", "member"]
  );
  if (!membership.ok) return membership.response;

  const { data, error } = await auth.supabase
    .from("experience_events")
    .delete()
    .eq("id", parsedId.data)
    .eq("workspace_id", parsedWs.data)
    .eq("user_id", auth.user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Unable to delete experience event." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Experience event not found or forbidden." }, { status: 404 });
  }

  await recordAuditEvent(auth.supabase, {
    userId: auth.user.id,
    workspaceId: parsedWs.data,
    action: "experience.deleted",
    resourceType: "experience_event",
    resourceId: data.id,
  });

  return NextResponse.json({ deletedId: data.id });
}
