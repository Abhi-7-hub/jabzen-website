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

/**
 * Resolves learning consent scoped cleanly to the active workspace first,
 * falling back to global user-level consent (workspace_id IS NULL), and defaulting
 * to proposal-only opt-in (true) when no explicit consent record exists yet.
 */
export async function resolveLearningConsent(
  supabase: SupabaseClient,
  input: {
    userId: string;
    workspaceId: string;
    scopes: string[];
  }
): Promise<boolean> {
  const { data: rows } = await supabase
    .from("consent_records")
    .select("workspace_id, granted, consent_scope, created_at")
    .eq("user_id", input.userId)
    .in("consent_scope", input.scopes)
    .or(`workspace_id.eq.${input.workspaceId},workspace_id.is.null`)
    .order("created_at", { ascending: false })
    .limit(10);

  if (!rows || rows.length === 0) {
    return true;
  }

  const workspaceSpecific = rows.find((r) => r.workspace_id === input.workspaceId);
  if (workspaceSpecific) {
    return Boolean(workspaceSpecific.granted);
  }

  const globalFallback = rows.find((r) => r.workspace_id === null);
  return globalFallback ? Boolean(globalFallback.granted) : true;
}
