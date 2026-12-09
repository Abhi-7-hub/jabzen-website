import { NextResponse } from "next/server";
import { computeMemoryContentHash, generateEmbedding } from "@/lib/ai/embeddings";
import { MEMORY_COLUMNS_PHASE6 } from "@/lib/ai/memory-lifecycle";
import {
  recordAuditEvent,
  requireAuthenticatedContext,
  requireWorkspaceMembership,
} from "@/lib/auth/guards";
import { ReindexMemoriesSchema } from "@/lib/validation/phase6";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = ReindexMemoriesSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid reindex parameters." },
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

  const { data: candidates, error: loadErr } = await auth.supabase
    .from("memory_records")
    .select(MEMORY_COLUMNS_PHASE6)
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("owner_id", auth.user.id)
    .in("embedding_status", ["pending", "failed", "lexical_only"])
    .order("updated_at", { ascending: false })
    .limit(parsed.data.limit);

  if (loadErr) {
    const missingSchema = ["42703", "42P01", "PGRST204"].includes(loadErr.code ?? "");
    return NextResponse.json(
      {
        error: missingSchema
          ? "Apply Phase 6 migration 0007 before semantic reindexing."
          : "Unable to query unindexed memories.",
      },
      { status: missingSchema ? 503 : 500 }
    );
  }

  let indexedCount = 0;
  let failedCount = 0;

  for (const row of candidates || []) {
    const emb = await generateEmbedding({
      text: `${row.title}: ${row.content}`,
      taskType: "document",
      rateLimitKey: `user:${auth.user.id}`,
    });

    const contentHash = computeMemoryContentHash(row.title, row.content);
    const updatePayload = emb.ok
      ? {
          embedding: emb.vectorLiteral,
          embedding_status: "indexed",
          embedding_provider: emb.provider,
          embedding_model: emb.model,
          embedding_dimension: emb.dimension,
          embedding_error: null,
          content_hash: contentHash,
        }
      : {
          embedding_status: emb.status,
          embedding_provider: emb.provider,
          embedding_model: emb.model,
          embedding_error: emb.message.slice(0, 220),
          content_hash: contentHash,
        };

    await auth.supabase
      .from("memory_records")
      .update(updatePayload)
      .eq("id", row.id)
      .eq("owner_id", auth.user.id);

    if (emb.ok) indexedCount++;
    else failedCount++;
  }

  if ((candidates || []).length > 0) {
    await recordAuditEvent(auth.supabase, {
      userId: auth.user.id,
      workspaceId: parsed.data.workspaceId,
      action: "memory.reindexed",
      resourceType: "memory_record",
      metadata: { attempted: candidates?.length ?? 0, indexedCount, failedCount },
    });
  }

  return NextResponse.json({
    attempted: candidates?.length ?? 0,
    indexedCount,
    failedCount,
  });
}
