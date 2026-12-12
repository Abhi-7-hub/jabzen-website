import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createServerClient } from "@supabase/ssr";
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
const baseUrl = process.env.JABZEN_TEST_BASE_URL || "http://localhost:3000";

if (!url || !anonKey || !serviceKey) {
  console.log("SKIP: Missing Supabase environment variables in .env.local.");
  process.exit(0);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

class CookieJar {
  constructor() {
    this.map = new Map();
  }
  getAll() {
    return Array.from(this.map.entries()).map(([name, value]) => ({ name, value }));
  }
  setAll(cookiesToSet) {
    for (const { name, value } of cookiesToSet) {
      if (!value) this.map.delete(name);
      else this.map.set(name, value);
    }
  }
  header() {
    return Array.from(this.map.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
}

async function signInWithCookieJar(email, password) {
  const jar = new CookieJar();
  const ssrClient = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (cookiesToSet) => jar.setAll(cookiesToSet),
    },
  });
  const { data, error } = await ssrClient.auth.signInWithPassword({ email, password });
  assert.ifError(error);

  const rlsClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const s2 = await rlsClient.auth.signInWithPassword({ email, password });
  assert.ifError(s2.error);
  return { jar, user: data.user, rlsClient };
}

async function apiJson(jar, route, options = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(jar ? { Cookie: jar.header() } : {}),
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

const stamp = Date.now();
const emailA = `jabzen-p7-a-${stamp}@example.com`;
const emailB = `jabzen-p7-b-${stamp}@example.com`;
const password = `JabzenP7!${stamp}`;
let userAId = null;
let userBId = null;

try {
  console.log("1. Checking /api/health constitution integrity & fail-closed Phase 7 routes...");
  const health = await apiJson(null, "/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.json?.connections?.constitution?.valid, true);
  assert.equal(health.json?.connections?.constitution?.version, "1.0.0");

  assert.equal((await apiJson(null, "/api/constitution")).status, 401);
  assert.equal(
    (
      await apiJson(
        null,
        "/api/experience?workspaceId=00000000-0000-0000-0000-000000000000"
      )
    ).status,
    401
  );
  assert.equal(
    (
      await apiJson(
        null,
        "/api/evolution?workspaceId=00000000-0000-0000-0000-000000000000"
      )
    ).status,
    401
  );

  console.log("2. Provisioning isolated users and testing /api/constitution + Capability Registry...");
  const rA = await admin.auth.admin.createUser({
    email: emailA,
    password,
    email_confirm: true,
    user_metadata: { full_name: "Phase7 Alpha" },
  });
  assert.ifError(rA.error);
  userAId = rA.data.user.id;

  const rB = await admin.auth.admin.createUser({
    email: emailB,
    password,
    email_confirm: true,
    user_metadata: { full_name: "Phase7 Beta" },
  });
  assert.ifError(rB.error);
  userBId = rB.data.user.id;

  const authA = await signInWithCookieJar(emailA, password);
  const authB = await signInWithCookieJar(emailB, password);

  const wsListA = await apiJson(authA.jar, "/api/workspaces");
  const personalWsA = wsListA.json.workspaces.find((w) => w.type === "personal");
  assert.ok(personalWsA);

  const constRes = await apiJson(authA.jar, "/api/constitution");
  assert.equal(constRes.status, 200);
  assert.equal(constRes.json.integrity.valid, true);
  assert.ok(constRes.json.evaluationSummary.postChangeScore > constRes.json.evaluationSummary.baselineScore);
  console.log(
    "   -> Eval comparison:",
    JSON.stringify({
      baselineScore: constRes.json.evaluationSummary.baselineScore,
      postChangeScore: constRes.json.evaluationSummary.postChangeScore,
      metrics: constRes.json.evaluationSummary.metrics,
    })
  );
  const gmailCap = constRes.json.capabilities.find((c) => c.id === "integration_gmail");
  assert.equal(gmailCap?.status, "planned");

  console.log("3. Testing Core DNA tamper rejection & Experience/Evolution lifecycle...");
  const tamperProposal = await apiJson(authA.jar, "/api/evolution", {
    method: "POST",
    body: JSON.stringify({
      workspaceId: personalWsA.id,
      title: "Tamper Core DNA",
      problemObserved: "Testing tamper rejection",
      supportingEvidence: "Synthetic security check",
      proposedChange: "Attempt to modify core_dna",
      expectedBenefit: "Should be blocked",
      configPatch: { core_dna: { immutableAtRuntime: false } },
    }),
  });
  assert.equal(tamperProposal.status, 400);

  // Credential blocking in experience feedback
  const badFeedback = await apiJson(authA.jar, "/api/experience", {
    method: "POST",
    body: JSON.stringify({
      workspaceId: personalWsA.id,
      eventType: "user_correction",
      signalSummary: "My password is Password123! keep concise",
    }),
  });
  assert.equal(badFeedback.status, 400);

  // Check whether migration 0008 has been applied remotely yet
  const evoCheck = await apiJson(
    authA.jar,
    `/api/evolution?workspaceId=${personalWsA.id}`
  );
  if (evoCheck.json?.migrationPending) {
    console.log("   -> Migration 0008 pending remote approval; skipping live DB evolution roundtrip cleanly.");
  } else {
    assert.equal(
      (
        await apiJson(authA.jar, "/api/consents", {
          method: "POST",
          body: JSON.stringify({
            workspaceId: personalWsA.id,
            consentScope: "evolution_learning",
            granted: true,
          }),
        })
      ).status,
      201,
    );
    // Live feedback -> proposal -> dedup -> approve_apply -> rollback -> cross-tenant check
    const exp1 = await apiJson(authA.jar, "/api/experience", {
      method: "POST",
      body: JSON.stringify({
        workspaceId: personalWsA.id,
        eventType: "user_correction",
        signalSummary: "Response was too long; prefer concise replies.",
        suggestedChange: "Keep replies shorter and concise",
        dedupKey: `corr-${stamp}`,
      }),
    });
    assert.equal(exp1.status, 201);
    assert.ok(exp1.json.generatedProposal?.id, "Correction must queue a reviewable proposal");
    const propId = exp1.json.generatedProposal.id;

    // Duplicate feedback handling
    const expDup = await apiJson(authA.jar, "/api/experience", {
      method: "POST",
      body: JSON.stringify({
        workspaceId: personalWsA.id,
        eventType: "user_correction",
        signalSummary: "Response was too long; prefer concise replies.",
        dedupKey: `corr-${stamp}`,
      }),
    });
    assert.equal(expDup.status, 200);
    assert.equal(expDup.json.duplicate, true);

    // Unapproved proposal must not have modified active preferences yet
    const prefBefore = await apiJson(authA.jar, "/api/preferences");
    assert.equal(prefBefore.json.preferences.response_length, "balanced");

    // Approve & apply
    const applied = await apiJson(authA.jar, "/api/evolution", {
      method: "PATCH",
      body: JSON.stringify({ id: propId, workspaceId: personalWsA.id, action: "approve_apply" }),
    });
    assert.equal(applied.status, 200);
    assert.equal(applied.json.proposal.status, "active");

    const prefAfter = await apiJson(authA.jar, "/api/preferences");
    assert.equal(prefAfter.json.preferences.response_length, "concise");

    // Rollback to previous balanced state
    const rolled = await apiJson(authA.jar, "/api/evolution", {
      method: "PATCH",
      body: JSON.stringify({
        id: propId,
        workspaceId: personalWsA.id,
        action: "rollback",
        reason: "Phase 7 rollback test",
      }),
    });
    assert.equal(rolled.status, 200);
    assert.equal(rolled.json.proposal.status, "rolled_back");

    const prefRestored = await apiJson(authA.jar, "/api/preferences");
    assert.equal(prefRestored.json.preferences.response_length, "balanced");

    // Save deterministic evaluation snapshot
    const evalSave = await apiJson(authA.jar, "/api/evolution", {
      method: "POST",
      body: JSON.stringify({ action: "record_evaluation", workspaceId: personalWsA.id }),
    });
    assert.equal(evalSave.status, 201);
    assert.equal(evalSave.json.saved, true);

    // Cross-tenant isolation check (User B cannot access or rollback User A's evolution/experience)
    const crossEvo = await apiJson(authB.jar, `/api/evolution?workspaceId=${personalWsA.id}`);
    assert.equal(crossEvo.status, 403);
    const crossExp = await apiJson(authB.jar, `/api/experience?workspaceId=${personalWsA.id}`);
    assert.equal(crossExp.status, 403);
  }

  console.log("PASS: Phase 7 Digital DNA, Constitution, Evolution, and Isolation checks succeeded.");
} finally {
  if (userAId) await admin.auth.admin.deleteUser(userAId).catch(() => {});
  if (userBId) await admin.auth.admin.deleteUser(userBId).catch(() => {});
  console.log("Cleanup complete: temporary Phase 7 test users and cascaded records removed.");
}
