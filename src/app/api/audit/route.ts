import { NextResponse } from "next/server";
import { requireAuthenticatedContext, requireWorkspaceMembership } from "@/lib/auth/guards";
import { UuidSchema } from "@/lib/validation/phase4";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const workspaceIdRaw = searchParams.get("workspaceId");

  let query = auth.supabase
    .from("audit_logs")
    .select("id, user_id, workspace_id, action, resource_type, resource_id, outcome, metadata, created_at")
    .order("created_at", { ascending: false })
    .limit(40);

  if (workspaceIdRaw) {
    const parsedId = UuidSchema.safeParse(workspaceIdRaw);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid workspaceId query parameter." }, { status: 400 });
    }
    const membership = await requireWorkspaceMembership(
      auth.supabase,
      auth.user.id,
      parsedId.data,
      ["owner", "admin"]
    );
    if (!membership.ok) return membership.response;
    query = query.eq("workspace_id", parsedId.data);
  } else {
    query = query.eq("user_id", auth.user.id);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Failed to load audit log." }, { status: 500 });
  }

  return NextResponse.json({ auditLogs: data ?? [] });
}
