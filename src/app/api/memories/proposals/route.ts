import { NextResponse } from "next/server";
import { inspectSensitiveMemoryContent } from "@/lib/ai/embeddings/credential-guard";
import { createMemoryWithEmbedding } from "@/lib/ai/memory-lifecycle";
import {
  recordAuditEvent,
  requireAuthenticatedContext,
  requireWorkspaceMembership,
} from "@/lib/auth/guards";
import { UuidSchema } from "@/lib/validation/phase4";
import {
  CreateMemoryProposalSchema,
  ResolveMemoryProposalSchema,
} from "@/lib/validation/phase6";
import type { PersistentMemoryCategory } from "@/types/database";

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
    .from("memory_proposals")
    .select("*")
    .eq("workspace_id", parsedWs.data)
    .eq("user_id", auth.user.id)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    if (["42P01", "PGRST205"].includes(error.code ?? "")) {
      return NextResponse.json({ proposals: [], migrationPending: true });
    }
    return NextResponse.json({ error: "Failed to load memory proposals." }, { status: 500 });
  }

  return NextResponse.json({ proposals: data ?? [], migrationPending: false });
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

  const parsed = CreateMemoryProposalSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid proposal payload." },
      { status: 400 }
    );
  }

  const guard = inspectSensitiveMemoryContent(`${parsed.data.title}\n${parsed.data.content}`);
  if (!guard.safe) {
    return NextResponse.json(
      { error: guard.reason || "Sensitive credentials cannot be proposed as memory." },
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

  const { data, error } = await auth.supabase
    .from("memory_proposals")
    .insert({
      workspace_id: parsed.data.workspaceId,
      user_id: auth.user.id,
      source_conversation_id: parsed.data.sourceConversationId ?? null,
      category: parsed.data.category,
      title: parsed.data.title,
      content: parsed.data.content,
      rationale: parsed.data.rationale ?? null,
      importance: parsed.data.importance,
      confidence: parsed.data.confidence,
      status: "pending",
    })
    .select("*")
    .single();

  if (error || !data) {
    const isMissingTable = ["42P01", "PGRST205"].includes(error?.code ?? "");
    return NextResponse.json(
      {
        error: isMissingTable
          ? "Apply Phase 6 migration 0007 before saving memory proposals."
          : "Unable to create memory proposal.",
      },
      { status: isMissingTable ? 503 : 500 }
    );
  }

  return NextResponse.json({ proposal: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = ResolveMemoryProposalSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid resolution payload." },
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

  const { data: proposal, error: loadErr } = await auth.supabase
    .from("memory_proposals")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (loadErr || !proposal) {
    return NextResponse.json({ error: "Memory proposal not found or forbidden." }, { status: 404 });
  }

  if (parsed.data.action === "reject") {
    const { data: rejected, error: rejErr } = await auth.supabase
      .from("memory_proposals")
      .update({ status: "rejected", resolved_at: new Date().toISOString() })
      .eq("id", proposal.id)
      .eq("user_id", auth.user.id)
      .select("*")
      .single();

    if (rejErr || !rejected) {
      return NextResponse.json({ error: "Unable to reject proposal." }, { status: 500 });
    }

    await recordAuditEvent(auth.supabase, {
      userId: auth.user.id,
      workspaceId: parsed.data.workspaceId,
      action: "memory.proposal_rejected",
      resourceType: "memory_proposal",
      resourceId: proposal.id,
    });

    return NextResponse.json({ proposal: rejected, memory: null });
  }

  // Approve -> promote into confirmed indexed memory_records row
  const created = await createMemoryWithEmbedding({
    supabase: auth.supabase,
    userId: auth.user.id,
    workspaceId: parsed.data.workspaceId,
    category: (parsed.data.editedCategory ?? proposal.category) as PersistentMemoryCategory,
    title: parsed.data.editedTitle ?? proposal.title,
    content: parsed.data.editedContent ?? proposal.content,
    source: "User Approved Proposal",
    confirmationStatus: "confirmed",
    visibility: "private",
    retentionPolicy: "persistent",
    importance: parsed.data.importance ?? proposal.importance ?? 3,
    sourceConversationId: proposal.source_conversation_id,
  });

  if (!created.ok || !created.memory) {
    return NextResponse.json(
      { error: created.error || "Unable to approve proposal into memory." },
      { status: created.status }
    );
  }

  const { data: approved, error: appErr } = await auth.supabase
    .from("memory_proposals")
    .update({
      status: "approved",
      approved_memory_id: created.memory.id,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", proposal.id)
    .eq("user_id", auth.user.id)
    .select("*")
    .single();

  if (appErr) {
    return NextResponse.json({ error: "Memory saved, but proposal status update failed." }, { status: 500 });
  }

  await recordAuditEvent(auth.supabase, {
    userId: auth.user.id,
    workspaceId: parsed.data.workspaceId,
    action: "memory.proposal_approved",
    resourceType: "memory_proposal",
    resourceId: proposal.id,
    metadata: { approvedMemoryId: created.memory.id },
  });

  return NextResponse.json({ proposal: approved, memory: created.memory });
}
