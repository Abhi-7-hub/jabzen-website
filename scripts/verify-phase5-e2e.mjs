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
      if (!value) {
        this.map.delete(name);
      } else {
        this.map.set(name, value);
      }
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
  assert.ok(data.user?.id);

  // Direct client for RLS verification
  const rlsClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const signIn2 = await rlsClient.auth.signInWithPassword({ email, password });
  assert.ifError(signIn2.error);

  return { jar, user: data.user, rlsClient, bearer: "Bearer " + signIn2.data.session.access_token };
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

async function streamChat(jar, payload, { abortAfterDeltas = 0 } = {}) {
  const controller = new AbortController();
  const res = await fetch(`${baseUrl}/api/ai/chat/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: jar.header(),
    },
    body: JSON.stringify(payload),
    signal: controller.signal,
  });

  if (!res.ok || !res.body) {
    return { status: res.status, meta: null, deltas: [], done: null, error: await res.text(), aborted: false };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let meta = null;
  const deltas = [];
  let done = null;
  let errorEvent = null;
  let aborted = false;

  try {
    while (true) {
      const { value, done: eof } = await reader.read();
      if (eof) break;
      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split("\n\n");
      buffer = frames.pop() ?? "";

      for (const frame of frames) {
        if (!frame.trim()) continue;
        let eventType = "message";
        const dataLines = [];
        for (const line of frame.split(/\r?\n/)) {
          if (line.startsWith("event:")) eventType = line.slice(6).trim();
          else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
        }
        const rawData = dataLines.join("\n");
        let parsed = null;
        try {
          parsed = rawData ? JSON.parse(rawData) : null;
        } catch {
          parsed = rawData;
        }

        if (eventType === "meta") meta = parsed;
        else if (eventType === "delta") {
          deltas.push(String(parsed?.text || ""));
          if (abortAfterDeltas > 0 && deltas.length >= abortAfterDeltas) {
            aborted = true;
            controller.abort();
            break;
          }
        } else if (eventType === "done") done = parsed;
        else if (eventType === "error") errorEvent = parsed;
      }

      if (aborted) break;
    }
  } catch (err) {
    if (!aborted) throw err;
  }

  return { status: res.status, meta, deltas, done, errorEvent, aborted };
}

const stamp = Date.now();
const emailA = `jabzen-p5-a-${stamp}@example.com`;
const emailB = `jabzen-p5-b-${stamp}@example.com`;
const password = `JabzenP5!${stamp}`;
let userAId = null;
let userBId = null;

try {
  console.log("1. Checking server /api/health & fail-closed unauthenticated access...");
  const healthRes = await apiJson(null, "/api/health");
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.json?.connections?.databaseSchemaReady, true);
  assert.equal(healthRes.json?.connections?.aiProviderStatus, "available");

  const unauthConv = await apiJson(
    null,
    "/api/conversations?workspaceId=00000000-0000-0000-0000-000000000000",
  );
  assert.equal(unauthConv.status, 401);

  console.log(
    "2. Provisioning two isolated test accounts and authenticating via @supabase/ssr cookies...",
  );
  const resA = await admin.auth.admin.createUser({
    email: emailA,
    password,
    email_confirm: true,
    user_metadata: { full_name: "Phase5 Tester Alpha" },
  });
  assert.ifError(resA.error);
  userAId = resA.data.user.id;

  const resB = await admin.auth.admin.createUser({
    email: emailB,
    password,
    email_confirm: true,
    user_metadata: { full_name: "Phase5 Tester Beta" },
  });
  assert.ifError(resB.error);
  userBId = resB.data.user.id;

  const authA = await signInWithCookieJar(emailA, password);
  const authB = await signInWithCookieJar(emailB, password);

  console.log("3. Loading Personal workspace & creating separate Professional workspace for User A...");
  const wsListA = await apiJson(authA.jar, "/api/workspaces");
  assert.equal(wsListA.status, 200);
  const personalWsA = wsListA.json.workspaces.find((w) => w.type === "personal");
  assert.ok(personalWsA, "User A should have an auto-created personal workspace");

  // Native clients send the verified Supabase token without browser cookies.
  const workspaceList = (Authorization, cookie) => fetch(baseUrl + "/api/workspaces", {
    headers: { Authorization, ...(cookie ? { Cookie: cookie } : {}) },
  });
  const nativeList = await workspaceList(authA.bearer);
  assert.equal(nativeList.status, 200);
  assert.ok((await nativeList.json()).workspaces.some(w => w.id === personalWsA.id));
  const otherList = await workspaceList(authB.bearer, authA.jar.header());
  assert.equal(otherList.status, 200);
  assert.ok(!(await otherList.json()).workspaces.some(w => w.id === personalWsA.id));
  assert.equal((await workspaceList("Bearer invalid", authA.jar.header())).status, 401);
  const key = "native-" + stamp;
  const nativeStream = (Authorization, cookie, header = key, extra = {}) => fetch(baseUrl + "/api/ai/chat/stream", {
    method: "POST",
    headers: { Authorization, "Content-Type": "application/json", ...(header ? { "X-Idempotency-Key": header } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify({
      workspaceId: personalWsA.id, message: "Namaste, kaise ho?", language: "hinglish",
      ...extra,
    }),
  });
  assert.equal((await nativeStream("Bearer invalid", authA.jar.header())).status, 401);
  assert.equal((await nativeStream(authB.bearer)).status, 403);
  const native = await nativeStream(authA.bearer);
  assert.equal(native.status, 200);
  assert.match(native.headers.get("content-type"), /text\/event-stream/);
  const events = await native.text();
  assert.match(events, /event: meta[\s\S]*event: delta[\s\S]*event: done/);
  assert.ok(!events.includes(authA.bearer.slice(7)));
  const meta = text => JSON.parse(text.split("event: meta\ndata: ")[1].split("\n")[0]);
  assert.equal(meta(events).client_message_id, key);
  const replay = await nativeStream(authA.bearer, null, null, { client_message_id: key });
  assert.equal(replay.status, 200);
  assert.equal(meta(await replay.text()).assistantMessageId, meta(events).assistantMessageId);
  assert.equal((await nativeStream(authA.bearer, null, key, { message: "Changed" })).status, 409);
  assert.equal((await nativeStream(authA.bearer, null, key, { client_message_id: "different" })).status, 409);
  assert.equal((await nativeStream(authA.bearer, null, "bad key")).status, 400);

  const consent = (Authorization, granted, workspaceId = personalWsA.id) => {
    const read = granted === undefined;
    return fetch(baseUrl + "/api/consents" + (read ? "?workspaceId=" + workspaceId : ""), {
      method: read ? "GET" : "POST",
      headers: { Authorization, "Content-Type": "application/json" },
      body: read ? undefined : JSON.stringify({ workspaceId, consentScope: "notification_cloud_sharing", granted }),
    });
  };
  const before = await (await consent(authA.bearer)).json();
  assert.equal(before.notificationCloudSharing, false);
  assert.equal((await consent(authA.bearer, true, null)).status, 400);
  assert.equal((await consent(authB.bearer, true)).status, 403);
  for (const granted of [true, false]) {
    assert.equal((await consent(authA.bearer, granted)).status, 201);
    assert.deepEqual(await (await consent(authA.bearer)).json(), { ...before, notificationCloudSharing: granted });
  }
  console.log("Native workspace listing, auth precedence, isolation and SSE passed.");

  const proWsCreate = await apiJson(authA.jar, "/api/workspaces", {
    method: "POST",
    body: JSON.stringify({ name: "IGPL Phase5 Studio", type: "professional" }),
  });
  assert.equal(proWsCreate.status, 201);
  const proWsA = proWsCreate.json.workspace;
  assert.ok(proWsA?.id);

  console.log("4. Seeding isolated memories & testing authorized context boundaries...");
  const personalMarker = `PERSONAL-CODE-${stamp % 10000}`;
  const proMarker = `IGPL-PRO-CODE-${stamp % 10000}`;
  const memPersonal = await apiJson(authA.jar, "/api/memories", {
    method: "POST",
    body: JSON.stringify({
      workspaceId: personalWsA.id,
      category: "personal",
      title: "Personal check code",
      content: `My private weekend focus code is ${personalMarker}.`,
      source: "user_input",
      confirmationStatus: "confirmed",
      consentGiven: true,
    }),
  });
  assert.equal(memPersonal.status, 201);

  const memPro = await apiJson(authA.jar, "/api/memories", {
    method: "POST",
    body: JSON.stringify({
      workspaceId: proWsA.id,
      category: "professional",
      title: "IGPL campaign code",
      content: `My IGPL campaign code is ${proMarker}.`,
      source: "user_input",
      confirmationStatus: "confirmed",
      consentGiven: true,
    }),
  });
  assert.equal(memPro.status, 201);

  const memCtxStream = await streamChat(authA.jar, {
    workspaceId: personalWsA.id,
    message:
      "What is my private weekend focus code in this workspace? Reply concisely with only the code if available.",
    language: "auto",
    clientRequestId: `req-mem-${stamp}`,
  });
  assert.equal(memCtxStream.status, 200);
  assert.ok(memCtxStream.meta?.conversationId, "SSE meta must return conversationId");
  assert.ok(memCtxStream.done, "SSE stream must emit done event");
  const memReply = memCtxStream.deltas.join("");
  assert.ok(
    memReply.includes(personalMarker),
    `Personal workspace reply should retrieve authorized personal memory (${personalMarker}), got: ${memReply}`,
  );
  assert.ok(
    !memReply.includes(proMarker),
    `Personal workspace must NEVER leak professional workspace memory (${proMarker})`,
  );

  const convId = memCtxStream.meta.conversationId;

  console.log("5. Verifying multi-turn recall, message deduplication & Hinglish conversation...");
  const dedupReqId = `req-turn2-${stamp}`;
  const turn2 = await streamChat(authA.jar, {
    workspaceId: personalWsA.id,
    conversationId: convId,
    message: "Mera naam Kabir hai, isko yaad rakhna is chat mein. Aur short Hinglish mein reply do.",
    language: "hinglish",
    clientRequestId: dedupReqId,
  });
  assert.equal(turn2.status, 200);
  assert.ok(turn2.deltas.join("").trim().length > 0);
  assert.equal(turn2.done?.status, "completed");

  // Repeat with exact same clientRequestId -> should not create duplicate user message
  const turn2Dup = await streamChat(authA.jar, {
    workspaceId: personalWsA.id,
    conversationId: convId,
    message: "Mera naam Kabir hai, isko yaad rakhna is chat mein. Aur short Hinglish mein reply do.",
    language: "hinglish",
    clientRequestId: dedupReqId,
  });
  assert.equal(turn2Dup.status, 200);
  assert.equal(turn2Dup.meta.assistantMessageId, turn2.meta.assistantMessageId);
  assert.equal(turn2Dup.deltas.join("").trim(), turn2.deltas.join("").trim());
  const conflict = await streamChat(authA.jar, {
    workspaceId: personalWsA.id,
    conversationId: convId,
    message: "Different request",
    language: "hinglish",
    clientRequestId: dedupReqId,
  });
  assert.equal(conflict.status, 409);
  const blocked = await streamChat(authA.jar, {
    workspaceId: personalWsA.id,
    message: "OTP: 123456",
    clientRequestId: "blocked-" + stamp,
  });
  assert.equal(blocked.status, 400);

  const turn3 = await streamChat(authA.jar, {
    workspaceId: personalWsA.id,
    conversationId: convId,
    message: "Mera naam kya bataya maine abhi?",
    language: "hinglish",
    clientRequestId: `req-turn3-${stamp}`,
  });
  assert.equal(turn3.status, 200);
  const recallReply = turn3.deltas.join("");
  assert.match(recallReply, /Kabir/i, `Multi-turn recall should remember Kabir, got: ${recallReply}`);

  const loadedConv = await apiJson(
    authA.jar,
    `/api/conversations/${convId}?workspaceId=${personalWsA.id}`,
  );
  assert.equal(loadedConv.status, 200);
  const userMsgsWithDedup = loadedConv.json.messages.filter((m) => m.client_request_id === dedupReqId);
  assert.equal(userMsgsWithDedup.length, 1, "Duplicate clientRequestId must store only 1 user turn");
  assert.ok(loadedConv.json.conversation.updated_at, "Conversation updated_at must stay populated");

  console.log("6. Verifying streaming interruption recovery & retry without duplicate user turns...");
  const longStream = await streamChat(
    authA.jar,
    {
      workspaceId: personalWsA.id,
      conversationId: convId,
      message:
        "Write 6 numbered bullet points explaining effective cricket brand storytelling for social media.",
      language: "en",
      clientRequestId: `req-abort-${stamp}`,
    },
    { abortAfterDeltas: 1 },
  );
  assert.equal(longStream.status, 200);
  assert.ok(longStream.aborted && longStream.meta?.assistantMessageId);
  const reload = () =>
    apiJson(authA.jar, "/api/conversations/" + convId + "?workspaceId=" + personalWsA.id);
  let afterAbort, lastAsst;
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 250));
    afterAbort = await reload();
    assert.equal(afterAbort.status, 200);
    lastAsst = afterAbort.json.messages.find((m) => m.id === longStream.meta.assistantMessageId);
    if (lastAsst && lastAsst.status !== "streaming") break;
  }
  assert.equal(lastAsst?.status, "interrupted");
  assert.ok(lastAsst.content.trim().length > 0);
  console.log(
    `   -> Aborted assistant message persisted with status="${lastAsst.status}", length=${lastAsst.content.length}`,
  );

  const beforeRetryUserCount = afterAbort.json.messages.filter((m) => m.role === "user").length;
  const retryRes = await streamChat(authA.jar, {
    workspaceId: personalWsA.id,
    conversationId: convId,
    message:
      "Write 6 numbered bullet points explaining effective cricket brand storytelling for social media.",
    language: "en",
    retryAssistantMessageId: lastAsst.id,
  });
  assert.equal(retryRes.status, 200);
  assert.equal(retryRes.done?.messageId, lastAsst.id, "Retry must update same assistant message ID");

  const afterRetry = await apiJson(
    authA.jar,
    `/api/conversations/${convId}?workspaceId=${personalWsA.id}`,
  );
  const afterRetryUserCount = afterRetry.json.messages.filter((m) => m.role === "user").length;
  assert.equal(afterRetryUserCount, beforeRetryUserCount, "Retry must not duplicate user messages");

  // Optional controlled run with a fresh single server and AI_RATE_LIMIT_PER_MINUTE=7.
  if (process.env.JABZEN_TEST_SEVEN_REQUEST_LIMIT === "1") {
    const counts = async () =>
      Promise.all(
        ["conversations", "conversation_messages", "memory_records"].map(async (table) => {
          const result = await authA.rlsClient
            .from(table)
            .select("id", { count: "exact", head: true })
            .eq("workspace_id", personalWsA.id);
          assert.ifError(result.error);
          return result.count;
        }),
      );
    const before = await counts();
    const refused = await streamChat(authA.jar, {
      workspaceId: personalWsA.id,
      message: "Remember that this request should never be stored.",
      clientRequestId: "quota-" + stamp,
    });
    assert.equal(refused.status, 429);
    assert.deepEqual(await counts(), before);
  }

  console.log(
    "7. Verifying fresh session restoration, search, rename, cross-tenant isolation & deletion...",
  );
  const freshAuthA = await signInWithCookieJar(emailA, password);
  const listSearch = await apiJson(
    freshAuthA.jar,
    `/api/conversations?workspaceId=${personalWsA.id}&q=weekend`,
  );
  assert.equal(listSearch.status, 200);
  assert.ok(listSearch.json.conversations.some((c) => c.id === convId));

  const renamed = await apiJson(freshAuthA.jar, `/api/conversations/${convId}`, {
    method: "PATCH",
    body: JSON.stringify({ workspaceId: personalWsA.id, title: "Kabir Focus Check" }),
  });
  assert.equal(renamed.status, 200);
  assert.equal(renamed.json.conversation.title, "Kabir Focus Check");

  // Cross-tenant API tests (User B against User A)
  const crossGet = await apiJson(
    authB.jar,
    `/api/conversations/${convId}?workspaceId=${personalWsA.id}`,
  );
  assert.ok(crossGet.status === 403 || crossGet.status === 404);

  const crossPatch = await apiJson(authB.jar, `/api/conversations/${convId}`, {
    method: "PATCH",
    body: JSON.stringify({ workspaceId: personalWsA.id, title: "Hacked" }),
  });
  assert.ok(crossPatch.status === 403 || crossPatch.status === 404);

  // Direct Supabase RLS check by User B
  const { data: rlsLeakConvs, error: rlsErr } = await authB.rlsClient
    .from("conversations")
    .select("id")
    .eq("id", convId);
  assert.ifError(rlsErr);
  assert.equal(rlsLeakConvs.length, 0, "RLS must prevent User B from selecting User A conversation");

  // Cross-workspace check (User A asking for personal convId inside proWsA)
  const crossWsGet = await apiJson(
    freshAuthA.jar,
    `/api/conversations/${convId}?workspaceId=${proWsA.id}`,
  );
  assert.equal(crossWsGet.status, 404);

  // Delete conversation
  const delRes = await apiJson(
    freshAuthA.jar,
    `/api/conversations/${convId}?workspaceId=${personalWsA.id}`,
    {
      method: "DELETE",
    },
  );
  assert.equal(delRes.status, 200);

  const getDeleted = await apiJson(
    freshAuthA.jar,
    `/api/conversations/${convId}?workspaceId=${personalWsA.id}`,
  );
  assert.equal(getDeleted.status, 404);

  console.log(
    "PASS: All live Phase 5 E2E conversation, streaming, context isolation, and RLS checks succeeded.",
  );
} finally {
  if (userAId) await admin.auth.admin.deleteUser(userAId).catch(() => {});
  if (userBId) await admin.auth.admin.deleteUser(userBId).catch(() => {});
  console.log("Cleanup complete: temporary Phase 5 test users and cascaded records removed.");
}
