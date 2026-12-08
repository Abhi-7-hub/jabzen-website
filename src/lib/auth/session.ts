import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { DbWorkspaceSummary, SessionStatus } from "@/types/database";

export async function getVerifiedSession(): Promise<SessionStatus> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      supabaseConfigured: false,
      authenticated: false,
      userId: null,
      email: null,
      workspaces: [],
    };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      supabaseConfigured: true,
      authenticated: false,
      userId: null,
      email: null,
      workspaces: [],
    };
  }

  const { data: memberships } = await supabase
    .from("workspace_memberships")
    .select("role, workspaces ( id, name, slug, type )")
    .eq("user_id", user.id);

  const workspaces: DbWorkspaceSummary[] = (memberships || [])
    .map((row) => {
      const ws = row.workspaces as unknown as {
        id: string;
        name: string;
        slug: string;
        type: "personal" | "professional";
      } | null;
      if (!ws) return null;
      return {
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        type: ws.type,
        role: row.role,
      };
    })
    .filter((w): w is DbWorkspaceSummary => w !== null);

  return {
    supabaseConfigured: true,
    authenticated: true,
    userId: user.id,
    email: user.email ?? null,
    workspaces,
  };
}
