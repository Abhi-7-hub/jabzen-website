import test from "node:test";
import assert from "node:assert/strict";
import { GET, POST } from "../src/app/api/v1/[...path]/route.ts";
import { geminiProvider } from "../src/lib/ai/providers/gemini.ts";

process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "fixture";
process.env.GEMINI_API_KEY = "fixture";
const uid = crypto.randomUUID(),
  ws = crypto.randomUUID(),
  conv = crypto.randomUUID();
const jwt = [
  "{}",
  JSON.stringify({ sub: uid, exp: Math.floor(Date.now() / 1000) + 3600 }),
  "test",
]
  .map((s) => Buffer.from(s).toString("base64url"))
  .join(".");
const user = { id: uid, role: "authenticated", user_metadata: {} };
function call(path, body, headers = {}) {
  const method = body ? "POST" : "GET";
  return (body ? POST : GET)(
    new Request("http://localhost/api/v1/" + path, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ path: path.split("?")[0].split("/") }) },
  );
}
function fixture(t, handler) {
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const url = new URL(input.url ?? input);
    if (url.pathname === "/auth/v1/user") return Response.json(user);
    if (url.pathname === "/rest/v1/workspaces")
      return Response.json([{ id: ws, owner_id: uid }]);
    return handler(url, options);
  });
}
test("PKCE validates proof shape and exchanges once without forwarding credentials", async (t) => {
  const proof = { code: crypto.randomUUID(), code_verifier: "a".repeat(64) };
  const calls = [];
  fixture(t, (url, options) => {
    calls.push([url, options]);
    return calls.length === 1
      ? Response.json({ access_token: jwt, refresh_token: "refresh" })
      : Response.json({}, { status: 400 });
  });
  assert.equal(
    (await call("auth/exchange", { ...proof, code_verifier: "short" })).status,
    400,
  );
  const response = await call("auth/exchange", proof, {
    Authorization: "Bearer expired",
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).workspace_id, ws);
  assert.equal(calls[0][0].search, "?grant_type=pkce");
  assert.equal(calls[0][1].headers.Authorization, undefined);
  assert.deepEqual(JSON.parse(calls[0][1].body), {
    auth_code: proof.code,
    code_verifier: proof.code_verifier,
  });
  assert.equal((await call("auth/exchange", proof)).status, 401);
});
const headers = { Authorization: "Bearer " + jwt, "X-Workspace-Id": ws };
test("message cursor enforces account, workspace and conversation filters", async (t) => {
  const rows = Array.from({ length: 26 }, () => ({ id: crypto.randomUUID() }));
  let url;
  fixture(t, (u) => {
    url = u;
    return Response.json(rows);
  });
  const path = "messages?conversation_id=" + conv;
  assert.equal((await call(path)).status, 401);
  assert.equal(
    (await call(path + "&after=bad", undefined, headers)).status,
    400,
  );
  const res = await call(path, undefined, headers);
  assert.equal(res.status, 200);
  const result = await res.json();
  assert.equal(result.next, rows[24].id);
  assert.equal(result.items.length, 25);
  assert.equal(url.pathname, "/rest/v1/conversation_messages");
  for (const [k, v] of Object.entries({
    workspace_id: ws,
    user_id: uid,
    conversation_id: conv,
  }))
    assert.equal(url.searchParams.get(k), "eq." + v);
  await call(path + "&after=" + result.next, undefined, headers);
  assert.equal(url.searchParams.get("id"), "gt." + result.next);
});
test("web preference edits remain visible without losing other Android DNA", async (t) => {
  fixture(t, () =>
    Response.json([
      {
        friendliness: "direct",
        response_length: "detailed",
        updated_at: new Date(5000).toISOString(),
        android_dna: {
          proactivity: 0.8,
          warmth: 0.7,
          analytical_depth: 0.4,
          hinglish_blend: 0.6,
          conciseness: 0.5,
          persona_archetype: "Test",
          updated_at: 1,
        },
      },
    ]),
  );
  const result = await (await call("dna/profile", undefined, headers)).json();
  assert.equal(result.proactivity, 0.8);
  assert.equal(result.warmth, 0.2);
  assert.equal(result.conciseness, 0.2);
  assert.equal(result.updated_at, 5000);
});
test("Gemini stream keeps final UTF-8 text and flags incomplete replies", async (t) => {
  let n = 0;
  fixture(
    t,
    () =>
      new Response(
        "data: " +
          JSON.stringify({
            candidates: [
              {
                content: { parts: [{ text: "नमस्ते" }] },
                finishReason: n++ === 0 ? "STOP" : undefined,
              },
            ],
          }),
      ),
  );
  for (const truncated of [false, true]) {
    let reply = "";
    const out = await geminiProvider.streamComplete(
      { messages: [{ role: "user", content: "hello" }] },
      5000,
      { onDelta: (s) => (reply += s) },
    );
    assert.equal(reply, "नमस्ते");
    assert.equal(out.truncated, truncated);
  }
  assert.equal(n, 2);
});
test("foreign workspace fails before history is read", async (t) => {
  const tables = [];
  t.mock.method(globalThis, "fetch", async (input) => {
    const url = new URL(input.url ?? input);
    if (url.pathname === "/auth/v1/user") return Response.json(user);
    tables.push(url.pathname);
    return Response.json([]);
  });
  const res = await call("conversations", undefined, headers);
  assert.equal(res.status, 403);
  assert.deepEqual(tables, [
    "/rest/v1/workspaces",
    "/rest/v1/workspace_memberships",
  ]);
});
test("a queued operation cannot change accounts during refresh", async (t) => {
  fixture(t, () => Response.json([]));
  const response = await call(
    "workspace/items",
    {},
    { ...headers, "X-Account-Id": crypto.randomUUID() },
  );
  assert.equal(response.status, 403);
});
