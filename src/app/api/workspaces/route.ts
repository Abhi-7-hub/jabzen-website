import { NextResponse } from "next/server";
import { recordAuditEvent, requireAuthenticatedContext } from "@/lib/auth/guards";
import { listVerifiedWorkspaces } from "@/lib/auth/session";
import { CreateWorkspaceSchema } from "@/lib/validation/phase4";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedContext(request);
  if (!auth.ok) return auth.response;

  const workspaces = await listVerifiedWorkspaces(auth.supabase, auth.user.id);
  return NextResponse.json({ workspaces }, { headers: { "Cache-Control": "private, no-store" } });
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

  const parsed = CreateWorkspaceSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid workspace parameters." },
      { status: 400 }
    );
  }

  // Prefer the atomic hardened RPC from 0002_phase4_rls_hardening.sql
  const { data: rpcWorkspace, error: rpcError } = await auth.supabase.rpc(
    "create_workspace_for_user",
    {
      p_name: parsed.data.name,
      p_type: parsed.data.type,
      p_org_id: null,
    }
  );

  if (!rpcError && rpcWorkspace) {
    return NextResponse.json(
      {
        workspace: {
          id: rpcWorkspace.id,
          name: rpcWorkspace.name,
          slug: rpcWorkspace.slug,
          type: rpcWorkspace.type,
          role: "owner",
        },
      },
      { status: 201 }
    );
  }

  // Fallback if only 0001 migration has been applied so far
  const baseSlug = parsed.data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "workspace";
  const slug = `${baseSlug.slice(0, 40)}-${Date.now().toString(36)}`;

  const { data: inserted, error: insertError } = await auth.supabase
    .from("workspaces")
    .insert({
      name: parsed.data.name,
      slug,
      type: parsed.data.type,
      owner_id: auth.user.id,
    })
    .select("id, name, slug, type")
    .single();

  if (insertError || !inserted) {
    return NextResponse.json(
      { error: "Unable to create workspace. Verify schema migrations are applied." },
      { status: 500 }
    );
  }

  const { error: membershipErr } = await auth.supabase.from("workspace_memberships").insert({
    workspace_id: inserted.id,
    user_id: auth.user.id,
    role: "owner",
  });

  if (membershipErr) {
    return NextResponse.json(
      { error: "Workspace created, but membership initialization failed." },
      { status: 500 }
    );
  }

  await recordAuditEvent(auth.supabase, {
    userId: auth.user.id,
    workspaceId: inserted.id,
    action: "workspace.created",
    resourceType: "workspace",
    resourceId: inserted.id,
    metadata: { type: inserted.type, slug: inserted.slug },
  });

  return NextResponse.json(
    {
      workspace: {
        ...inserted,
        role: "owner",
      },
    },
    { status: 201 }
  );
}
