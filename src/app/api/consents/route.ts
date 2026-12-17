import { NextResponse } from "next/server";
import {
  resolveLearningConsent,
  recordAuditEvent,
  requireAuthenticatedContext,
  requireWorkspaceMembership,
} from "@/lib/auth/guards";
import { RecordConsentSchema } from "@/lib/validation/phase4";

function scopeMismatch(request: Request, user: string, workspace?: string | null) {
  const account = request.headers.get("X-Account-Id");
  const selected = request.headers.get("X-Workspace-Id");
  return (account !== null && account !== user) ||
    (selected !== null && selected !== workspace) ||
    (account !== null && !workspace);
}

export async function GET(request: Request) {
  const auth = await requireAuthenticatedContext(request);
  if (!auth.ok) return auth.response;

  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (scopeMismatch(request, auth.user.id, workspaceId))
    return NextResponse.json({ error: "Scope mismatch." }, { status: 403 });
  if (workspaceId) {
    const membership = await requireWorkspaceMembership(auth.supabase, auth.user.id, workspaceId);
    if (!membership.ok) return membership.response;
    const input = { userId: auth.user.id, workspaceId };
    const [memory, evolution, notificationCloudSharing] = await Promise.all([
      resolveLearningConsent(auth.supabase, { ...input, purpose: "memory_learning" }),
      resolveLearningConsent(auth.supabase, { ...input, purpose: "evolution_learning" }),
      resolveLearningConsent(auth.supabase, { ...input, purpose: "notification_cloud_sharing" }),
    ]);
    return NextResponse.json({ memory, evolution, notificationCloudSharing }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const { data, error } = await auth.supabase
    .from("consent_records")
    .select(
      "id, user_id, workspace_id, consent_scope, granted, policy_version, granted_at, revoked_at, created_at",
    )
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: "Failed to load consent records." }, { status: 500 });
  }

  return NextResponse.json({ consents: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedContext(request);
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = RecordConsentSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid consent payload." },
      { status: 400 }
    );
  }

  if (parsed.data.consentScope === "notification_cloud_sharing" && !parsed.data.workspaceId)
    return NextResponse.json({ error: "Workspace required." }, { status: 400 });

  if (scopeMismatch(request, auth.user.id, parsed.data.workspaceId))
    return NextResponse.json({ error: "Scope mismatch." }, { status: 403 });
  if (parsed.data.workspaceId) {
    const membership = await requireWorkspaceMembership(
      auth.supabase,
      auth.user.id,
      parsed.data.workspaceId
    );
    if (!membership.ok) return membership.response;
  }

  const now = new Date().toISOString();
  const { data, error } = await auth.supabase
    .from("consent_records")
    .insert({
      user_id: auth.user.id,
      workspace_id: parsed.data.workspaceId ?? null,
      consent_scope: parsed.data.consentScope,
      granted: parsed.data.granted,
      policy_version: parsed.data.policyVersion,
      granted_at: parsed.data.granted ? now : null,
      revoked_at: parsed.data.granted ? null : now,
    })
    .select("id, user_id, workspace_id, consent_scope, granted, policy_version, granted_at, revoked_at, created_at")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Unable to record consent." }, { status: 500 });
  }

  await recordAuditEvent(auth.supabase, {
    userId: auth.user.id,
    workspaceId: parsed.data.workspaceId ?? null,
    action: parsed.data.granted ? "consent.granted" : "consent.revoked",
    resourceType: "consent_record",
    resourceId: data.id,
    metadata: { scope: data.consent_scope, version: data.policy_version },
  });

  return NextResponse.json({ consent: data }, { status: 201 });
}
