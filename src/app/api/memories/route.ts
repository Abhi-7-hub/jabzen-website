import { NextResponse } from "next/server";
import {
  recordAuditEvent,
  requireAuthenticatedContext,
  requireWorkspaceMembership,
} from "@/lib/auth/guards";
import {
  CreateMemorySchema,
  UpdateMemorySchema,
  UuidSchema,
} from "@/lib/validation/phase4";

const MEMORY_COLUMNS =
  "id, workspace_id, owner_id, category, title, content, source, confidence, confirmation_status, visibility, retention_policy, created_at, updated_at";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  const parsedId = UuidSchema.safeParse(workspaceId);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Valid workspaceId query parameter is required." }, { status: 400 });
  }

  const membership = await requireWorkspaceMembership(auth.supabase, auth.user.id, parsedId.data);
  if (!membership.ok) return membership.response;

  const { data, error } = await auth.supabase
    .from("memory_records")
    .select(MEMORY_COLUMNS)
    .eq("workspace_id", parsedId.data)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: "Failed to load workspace memories." }, { status: 500 });
  }

  return NextResponse.json({ memories: data ?? [] });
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

  const parsed = CreateMemorySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid memory payload." },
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

  const confirmedAt =
    parsed.data.confirmationStatus === "confirmed" ? new Date().toISOString() : null;

  const { data, error } = await auth.supabase
    .from("memory_records")
    .insert({
      owner_id: auth.user.id,
      workspace_id: parsed.data.workspaceId,
      category: parsed.data.category,
      title: parsed.data.title,
      content: parsed.data.content,
      source: parsed.data.source,
      confidence: parsed.data.confirmationStatus === "confirmed" ? 1.0 : 0.75,
      confirmation_status: parsed.data.confirmationStatus,
      visibility: parsed.data.visibility,
      retention_policy: parsed.data.retentionPolicy,
      confirmed_by: confirmedAt ? auth.user.id : null,
      confirmed_at: confirmedAt,
    })
    .select(MEMORY_COLUMNS)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Unable to save memory record." }, { status: 500 });
  }

  await recordAuditEvent(auth.supabase, {
    userId: auth.user.id,
    workspaceId: parsed.data.workspaceId,
    action: "memory.created",
    resourceType: "memory_record",
    resourceId: data.id,
    metadata: {
      category: data.category,
      confirmation_status: data.confirmation_status,
      visibility: data.visibility,
    },
  });

  return NextResponse.json({ memory: data }, { status: 201 });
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

  const parsed = UpdateMemorySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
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

  const updates: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.content !== undefined) updates.content = parsed.data.content;
  if (parsed.data.visibility !== undefined) updates.visibility = parsed.data.visibility;
  if (parsed.data.retentionPolicy !== undefined) {
    updates.retention_policy = parsed.data.retentionPolicy;
  }
  if (parsed.data.confirmationStatus !== undefined) {
    updates.confirmation_status = parsed.data.confirmationStatus;
    if (parsed.data.confirmationStatus === "confirmed") {
      updates.confirmed_by = auth.user.id;
      updates.confirmed_at = new Date().toISOString();
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No updatable fields supplied." }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("memory_records")
    .update(updates)
    .eq("id", parsed.data.id)
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("owner_id", auth.user.id)
    .select(MEMORY_COLUMNS)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Unable to update memory record." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Memory record not found or forbidden." }, { status: 404 });
  }

  await recordAuditEvent(auth.supabase, {
    userId: auth.user.id,
    workspaceId: parsed.data.workspaceId,
    action: "memory.updated",
    resourceType: "memory_record",
    resourceId: data.id,
  });

  return NextResponse.json({ memory: data });
}

export async function DELETE(request: Request) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const parsedId = UuidSchema.safeParse(searchParams.get("id"));
  const parsedWsId = UuidSchema.safeParse(searchParams.get("workspaceId"));

  if (!parsedId.success || !parsedWsId.success) {
    return NextResponse.json(
      { error: "Valid id and workspaceId query parameters are required." },
      { status: 400 }
    );
  }

  const membership = await requireWorkspaceMembership(
    auth.supabase,
    auth.user.id,
    parsedWsId.data,
    ["owner", "admin", "manager", "member"]
  );
  if (!membership.ok) return membership.response;

  const { data, error } = await auth.supabase
    .from("memory_records")
    .delete()
    .eq("id", parsedId.data)
    .eq("workspace_id", parsedWsId.data)
    .eq("owner_id", auth.user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Unable to delete memory record." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Memory record not found or forbidden." }, { status: 404 });
  }

  await recordAuditEvent(auth.supabase, {
    userId: auth.user.id,
    workspaceId: parsedWsId.data,
    action: "memory.deleted",
    resourceType: "memory_record",
    resourceId: data.id,
  });

  return NextResponse.json({ deletedId: data.id });
}
