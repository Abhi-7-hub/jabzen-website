import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServerEnv } from "@/lib/env";
import type { MemberRole } from "@/types/database";

export type AuthContextResult =
  | { ok: true; supabase: SupabaseClient; user: User }
  | { ok: false; response: NextResponse };

// Opt in only on routes that explicitly pass the request. An invalid header
// must never silently authenticate through a browser cookie instead.
export async function requireAuthenticatedContext(request?: Request): Promise<AuthContextResult> {
  const header = request?.headers.get("authorization");
  if (header != null) {
    const deny = (): AuthContextResult => ({
      ok: false,
      response: NextResponse.json(
        { code: "unauthorized", message: "A valid Supabase user session is required." },
        { status: 401, headers: { "WWW-Authenticate": "Bearer", "Cache-Control": "no-store" } },
      ),
    });
    const token = header.length <= 8192 && /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(header)?.[1];
    if (!token) return deny();
    const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: key } = getServerEnv();
    if (!url || !key) {
      return { ok: false, response: NextResponse.json({code:"supabase_not_configured"}, {status:503}) };
    }
    // The same user credential is verified by Auth and used by PostgREST for RLS.
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: "Bearer " + token } },
    });
    const { data: { user }, error } = await supabase.auth.getUser(token);
    // A provider outage is not an expired session. Do not start the mobile
    // refresh loop or discard a valid offline account on transient failures.
    if (error && (!error.status || error.status === 429 || error.status >= 500)) {
      return { ok: false, response: NextResponse.json(
        { code: "auth_unavailable" },
        { status: error.status === 429 ? 429 : 503, headers: { "Cache-Control": "no-store" } },
      ) };
    }
    if (error || !user || user.role !== "authenticated" || user.is_anonymous) return deny();
    return { ok: true, supabase, user };
  }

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
  input: { userId: string; workspaceId: string; purpose: "memory_learning" | "evolution_learning" | "notification_cloud_sharing" },
): Promise<boolean> {
  try {
    const decision = async (scope: string) => {
      const scopes = scope === "notification_cloud_sharing" ? [input.workspaceId] : [input.workspaceId, null];
      for (const workspace of scopes) {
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
    if (input.purpose !== "memory_learning") return true;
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
