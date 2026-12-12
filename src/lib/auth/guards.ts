import type { SupabaseClient, User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { MemberRole } from "@/types/database";

export type AuthContextResult =
  | { ok: true; supabase: SupabaseClient; user: User }
  | { ok: false; response: NextResponse };

export async function requireAuthenticatedContext(): Promise<AuthContextResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          configured: false,
          code: "supabase_not_configured",
          message: "Configure Supabase credentials in .env.local before using cloud persistence.",
        },
        { status: 503 }
      ),
    };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          configured: true,
          code: "unauthorized",
          message: "Sign in required to access workspace resources.",
        },
        { status: 401 }
      ),
    };
  }

  return { ok: true, supabase, user };
}

export async function requireWorkspaceMembership(
  supabase: SupabaseClient,
  userId: string,
  workspaceId: string,
  allowedRoles?: MemberRole[]
): Promise<{ ok: true; role: MemberRole } | { ok: false; response: NextResponse }> {
  const { data: ws } = await supabase
    .from("workspaces")
    .select("id, owner_id")
    .eq("id", workspaceId)
    .maybeSingle();

  if (ws && ws.owner_id === userId) {
    return { ok: true, role: "owner" };
  }

  const { data: membership } = await supabase
    .from("workspace_memberships")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!membership) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          code: "forbidden",
          message: "Workspace not found or access denied.",
        },
        { status: 403 }
      ),
    };
  }

  const role = membership.role as MemberRole;
  if (allowedRoles && !allowedRoles.includes(role)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          code: "insufficient_role",
          message: "Your workspace role does not permit this operation.",
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, role };
}

export async function recordAuditEvent(
  supabase: SupabaseClient,
  input: {
    userId: string;
    workspaceId?: string | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    outcome?: "success" | "denied" | "error";
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  try {
    await supabase.from("audit_logs").insert({
      user_id: input.userId,
      workspace_id: input.workspaceId ?? null,
      action: input.action,
      resource_type: input.resourceType,
      resource_id: input.resourceId ?? null,
      outcome: input.outcome ?? "success",
      metadata: input.metadata ?? {},
    });
  } catch {
    // Non-blocking until schema migrations are applied; RLS guarantees only own user inserts succeed.
  }
}


/** An explicit grant for the purpose is required. A workspace decision
 * supersedes the global one for that purpose only. */
export async function resolveLearningConsent(
  supabase: SupabaseClient,
  input: { userId: string; workspaceId: string; purpose: "memory_learning" | "evolution_learning" },
): Promise<boolean> {
  try {
    const decision = async (scope: string) => {
      for (const workspace of [input.workspaceId, null]) {
        const q = supabase
          .from("consent_records")
          .select("granted, revoked_at")
          .eq("user_id", input.userId)
          .eq("consent_scope", scope);
        const { data, error } = await (
          workspace ? q.eq("workspace_id", workspace) : q.is("workspace_id", null)
        )
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) throw error;
        if (data) return data.granted === true && !data.revoked_at;
      }
      return null;
    };
    if ((await decision(input.purpose)) !== true) return false;
    if (input.purpose === "evolution_learning") return true;
    const { data, error } = await supabase
      .from("workspaces")
      .select("type")
      .eq("id", input.workspaceId)
      .single();
    if (error || !["personal", "professional"].includes(data?.type)) return false;
    return (await decision("memory_" + data.type)) !== false;
  } catch {
    return false;
  }
}
