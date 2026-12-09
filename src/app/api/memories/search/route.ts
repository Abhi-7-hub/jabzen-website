import { NextResponse } from "next/server";
import { searchWorkspaceMemories } from "@/lib/ai/memory-retrieval";
import {
  requireAuthenticatedContext,
  requireWorkspaceMembership,
} from "@/lib/auth/guards";
import { MemorySearchSchema } from "@/lib/validation/phase6";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = MemorySearchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid search parameters." },
      { status: 400 }
    );
  }

  const membership = await requireWorkspaceMembership(
    auth.supabase,
    auth.user.id,
    parsed.data.workspaceId
  );
  if (!membership.ok) return membership.response;

  const result = await searchWorkspaceMemories({
    supabase: auth.supabase,
    userId: auth.user.id,
    workspaceId: parsed.data.workspaceId,
    query: parsed.data.query,
    category: parsed.data.category ?? null,
    matchCount: parsed.data.limit,
    minSimilarity: parsed.data.minSimilarity,
    markRetrieved: false,
  });

  return NextResponse.json(result);
}
