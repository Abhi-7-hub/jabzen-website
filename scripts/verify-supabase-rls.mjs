import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return {};
  const raw = fs.readFileSync(envPath, "utf8");
  const out = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

const fileEnv = loadEnvLocal();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || fileEnv.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || fileEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || fileEnv.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  console.log(
    "SKIP: Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY in .env.local.\n" +
      "Configure .env.local per docs/PHASE_4_SETUP_GUIDE.md, apply migrations 0001 and 0002, then run `npm run verify:rls`."
  );
  process.exit(0);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const stamp = Date.now();
const emailA = `jabzen-rls-a-${stamp}@example.com`;
const emailB = `jabzen-rls-b-${stamp}@example.com`;
const password = `JabzenRls!${stamp}`;

let userAId = null;
let userBId = null;
const createdProjectIds = [];
const createdTaskIds = [];

async function signInIsolated(email) {
  const client = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  assert.ifError(error);
  return client;
}

try {
  console.log("1. Provisioning two isolated test users via Supabase Admin API...");
  const resA = await admin.auth.admin.createUser({
    email: emailA,
    password,
    email_confirm: true,
    user_metadata: { full_name: "Tenant Alpha" },
  });
  assert.ifError(resA.error);
  userAId = resA.data.user.id;

  const resB = await admin.auth.admin.createUser({
    email: emailB,
    password,
    email_confirm: true,
    user_metadata: { full_name: "Tenant Beta" },
  });
  assert.ifError(resB.error);
  userBId = resB.data.user.id;

  const clientA = await signInIsolated(emailA);
  const clientB = await signInIsolated(emailB);

  console.log("2. Verifying auto-provisioned Personal Intelligence workspaces & create_workspace_for_user RPC...");
  const { data: wsAList, error: wsAErr } = await clientA.from("workspaces").select("id, name, owner_id");
  assert.ifError(wsAErr);
  assert.equal(wsAList.length, 1, "Tenant A must see only their own 1 auto-created workspace");
  const wsAId = wsAList[0].id;

  const { data: wsBList, error: wsBErr } = await clientB.from("workspaces").select("id, name, owner_id");
  assert.ifError(wsBErr);
  assert.equal(wsBList.length, 1, "Tenant B must see only their own 1 auto-created workspace");
  const wsBId = wsBList[0].id;
  assert.notEqual(wsAId, wsBId);

  const { data: proWsA, error: proWsErr } = await clientA.rpc("create_workspace_for_user", {
    p_name: "IGPL Ops Test",
    p_type: "professional",
    p_org_id: null,
  });
  assert.ifError(proWsErr);
  assert.ok(proWsA?.id, "create_workspace_for_user RPC must create and return professional workspace");

  console.log("3. Testing cross-tenant isolation on memory_records, projects, tasks, consents, and audit_logs...");
  const { data: memA, error: memAErr } = await clientA
    .from("memory_records")
    .insert({
      owner_id: userAId,
      workspace_id: wsAId,
      category: "personal",
      title: "Alpha Secret",
      content: "Private tenant A memory",
      source: "User Confirmed",
      confirmation_status: "confirmed",
      visibility: "private",
    })
    .select("id")
    .single();
  assert.ifError(memAErr);

  const { data: leakedMem } = await clientB.from("memory_records").select("id").eq("id", memA.id);
  assert.equal(leakedMem?.length ?? 0, 0, "Cross-tenant SELECT on memory_records MUST return 0 rows");

  const { data: crossUpdatedMem } = await clientB
    .from("memory_records")
    .update({ title: "Tampered" })
    .eq("id", memA.id)
    .select("id");
  assert.equal(crossUpdatedMem?.length ?? 0, 0, "Cross-tenant UPDATE on memory_records MUST affect 0 rows");

  const { data: crossDeletedMem } = await clientB
    .from("memory_records")
    .delete()
    .eq("id", memA.id)
    .select("id");
  assert.equal(crossDeletedMem?.length ?? 0, 0, "Cross-tenant DELETE on memory_records MUST affect 0 rows");

  const { error: crossInsertErr } = await clientB.from("memory_records").insert({
    owner_id: userBId,
    workspace_id: wsAId,
    category: "personal",
    title: "Injection",
    content: "Should fail RLS",
    source: "Attacker",
  });
  assert.ok(crossInsertErr, "Cross-tenant INSERT into another user's workspace MUST fail RLS");

  const { error: crossConsentErr } = await clientB.from("consent_records").insert({
    user_id: userBId,
    workspace_id: wsAId,
    consent_scope: "microphone",
    granted: true,
  });
  assert.ok(crossConsentErr, "Cross-tenant consent_records workspace_id injection MUST fail RLS");

  const { error: crossAuditErr } = await clientB.from("audit_logs").insert({
    user_id: userBId,
    workspace_id: wsAId,
    action: "spoofed.action",
    resource_type: "workspace",
  });
  assert.ok(crossAuditErr, "Cross-tenant audit_logs INSERT MUST fail RLS");

  const { data: projA, error: projAErr } = await clientA
    .from("projects")
    .insert({
      workspace_id: wsAId,
      created_by: userAId,
      name: "Tenant A Confidential Project",
    })
    .select("id")
    .single();
  assert.ifError(projAErr);
  createdProjectIds.push(projA.id);

  const { error: crossTaskProjErr } = await clientB.from("tasks").insert({
    workspace_id: wsBId,
    project_id: projA.id,
    created_by: userBId,
    title: "Cross-tenant project link attack",
  });
  assert.ok(crossTaskProjErr, "Cross-tenant project_id reference in tasks MUST fail RLS");

  console.log("4. Verifying private vs shared visibility + RBAC viewer restriction in shared workspace...");
  const { error: addViewerErr } = await clientA.from("workspace_memberships").insert({
    workspace_id: wsAId,
    user_id: userBId,
    role: "viewer",
  });
  assert.ifError(addViewerErr);

  const { data: viewerVisible } = await clientB
    .from("memory_records")
    .select("id, visibility")
    .eq("workspace_id", wsAId);
  assert.equal(viewerVisible?.length ?? 0, 0, "Private memories must stay hidden even from workspace members");

  const { error: viewerProjectWriteErr } = await clientB.from("projects").insert({
    workspace_id: wsAId,
    created_by: userBId,
    name: "Unauthorized Viewer Project",
  });
  assert.ok(viewerProjectWriteErr, "Viewer role MUST be blocked from creating projects via RLS");

  console.log("PASS: All live Supabase RLS & multi-tenant isolation checks succeeded.");
} finally {
  // Clean up RESTRICT-referenced rows before deleting auth users/profiles
  if (createdTaskIds.length > 0) {
    await admin.from("tasks").delete().in("id", createdTaskIds);
  }
  if (createdProjectIds.length > 0) {
    await admin.from("projects").delete().in("id", createdProjectIds);
  }
  if (userAId) await admin.auth.admin.deleteUser(userAId);
  if (userBId) await admin.auth.admin.deleteUser(userBId);
  console.log("Cleanup complete: temporary RLS test projects and users removed.");
}
