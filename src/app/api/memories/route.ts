import { NextResponse } from "next/server";
import { getEmbeddingConfigStatus } from "@/lib/ai/embeddings";
import {
  createMemoryWithEmbedding,
  listWorkspaceMemoriesSafe,
  updateMemoryWithReembed,
} from "@/lib/ai/memory-lifecycle";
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

  const category = searchParams.get("category")?.trim() || null;
  const query = searchParams.get("q")?.trim() || "";

  const listed = await listWorkspaceMemoriesSafe({
    supabase: auth.supabase,
    workspaceId: parsedId.data,
    category,
    searchQuery: query || null,
    limit: 100,
  });

  if (listed.error) {
    return NextResponse.json({ error: listed.error }, { status: 500 });
  }

  return NextResponse.json({
    memories: listed.memories,
    embeddingConfig: getEmbeddingConfigStatus(),
  });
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

  const res = await createMemoryWithEmbedding({
    supabase: auth.supabase,
    userId: auth.user.id,
    workspaceId: parsed.data.workspaceId,
    category: parsed.data.category,
    title: parsed.data.title,
    content: parsed.data.content,
    source: parsed.data.source,
    confirmationStatus: parsed.data.confirmationStatus,
    visibility: parsed.data.visibility,
    retentionPolicy: parsed.data.retentionPolicy,
    importance: parsed.data.importance,
    sourceConversationId: parsed.data.sourceConversationId ?? null,
  });

  if (!res.ok || !res.memory) {
    return NextResponse.json({ error: res.error || "Unable to save memory record." }, { status: res.status });
  }

  return NextResponse.json(
    { memory: res.memory, duplicate: Boolean(res.duplicate) },
    { status: res.status }
  );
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

  const res = await updateMemoryWithReembed({
    supabase: auth.supabase,
    userId: auth.user.id,
    workspaceId: parsed.data.workspaceId,
    id: parsed.data.id,
    category: parsed.data.category,
    title: parsed.data.title,
    content: parsed.data.content,
    confirmationStatus: parsed.data.confirmationStatus,
    visibility: parsed.data.visibility,
    retentionPolicy: parsed.data.retentionPolicy,
    importance: parsed.data.importance,
  });

  if (!res.ok || !res.memory) {
    return NextResponse.json({ error: res.error || "Unable to update memory record." }, { status: res.status });
  }

  return NextResponse.json({ memory: res.memory });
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

  // Match the exact snapshot the user confirmed, including Postgres microseconds.
  const version = request.headers.get("If-Match")?.match(
    /^"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2}))"$/,
  )?.[1];
  if (!version || !Number.isFinite(Date.parse(version))) {
    return NextResponse.json({ error: "Refresh the memory before deletion." }, { status: 428 });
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
    .eq("updated_at", version)
    .eq("id", parsedId.data)
    .eq("workspace_id", parsedWsId.data)
    .eq("owner_id", auth.user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Unable to delete memory record." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Memory changed or unavailable. Refresh before retrying." }, { status: 412 });
  }

  await recordAuditEvent(auth.supabase, {
    userId: auth.user.id,
    workspaceId: parsedWsId.data,
    action: "memory.deleted",
    metadata: { via: "memory_delete_api" },
    resourceType: "memory_record",
    resourceId: data.id,
  });

  return NextResponse.json({
    deletedId: data.id,
    note: "Memory and embedding removed; original conversation messages remain intact.",
  });
}
