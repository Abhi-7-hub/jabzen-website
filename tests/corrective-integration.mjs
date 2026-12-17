import test from "node:test";
import assert from "node:assert/strict";
import { GET, POST, PUT } from "../src/app/api/v1/[...path]/route.ts";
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

test("web DNA edits reject stale and future device clocks, preserving exact retries", async (t) => {
  const saved = {
    proactivity: 0.5,
    warmth: 0.7,
    analytical_depth: 0.5,
    hinglish_blend: 0.5,
    conciseness: 0.5,
    persona_archetype: "Executive Co-Pilot",
    updated_at: 5000,
  };
  const writes = [];
  fixture(t, (url, opt) => {
    if (opt.method === "PATCH") writes.push(url);
    return Response.json([
      {
        friendliness: "warm",
        response_length: "balanced",
        android_dna: saved,
        updated_at: new Date(5000).toISOString(),
      },
    ]);
  });
  const put = (delta) =>
    PUT(
      new Request("http://localhost/api/v1/dna/profile", {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ ...saved, ...delta }),
      }),
      { params: Promise.resolve({ path: ["dna", "profile"] }) },
    );
  for (const updated_at of [1, Date.now()])
    assert.equal((await put({ updated_at, warmth: 0.4 })).status, 409);
  assert.equal((await put({ updated_at: 1 })).status, 200);
  assert.equal(writes.length, 0);
  assert.equal((await put({ warmth: 0.4 })).status, 200);
  assert.equal(writes.length, 1);
  assert.equal(
    writes[0].searchParams.get("updated_at"),
    "eq." + new Date(5000).toISOString(),
  );
});

for (const [path, table, owner] of [
  ["workspace/sync", "tasks", "created_by"],
  ["memory/semantic", "memory_records", "owner_id"],
]) {
  test(
    path +
      " preserves page boundaries during concurrent deletes and applies tombstones",
    async (t) => {
      const ids = Array.from({ length: 201 }, () => crypto.randomUUID()).sort();
      const rows = ids.map((id) => ({
        id,
        sync_revision: 1,
        sync_fields: {},
        title: "task",
        content: "memory",
        category: "personal",
        updated_at: new Date().toISOString(),
      }));
      const requests = [];
      fixture(t, (url) => {
        requests.push(url);
        if (url.pathname.endsWith("/" + table)) {
          if (!url.searchParams.has("id"))
            return Response.json(rows.slice(0, 200));
          return Response.json(rows.slice(200));
        }
        if (url.pathname.endsWith("/sync_tombstones"))
          return Response.json([
            {
              id: ids[0],
              sync_revision: 2,
              updated_at: new Date().toISOString(),
              kind: table === "tasks" ? "TASK" : "MEMORY",
            },
          ]);
        return Response.json([]);
      });
      const res = await call(path + "?since=0", undefined, headers);
      assert.equal(res.status, 200);
      const output = await res.json();
      assert.equal(output.length, 201);
      assert.equal(output.find((x) => x.id === ids[0]).deleted, true);
      assert.equal(output.find((x) => x.id === ids[200]).revision, 1);
      assert.equal(requests[1].searchParams.get("id"), "gt." + ids[199]);
      for (const url of requests) {
        assert.equal(url.searchParams.get("workspace_id"), "eq." + ws);
        assert.equal(
          url.searchParams.get(
            url.pathname.endsWith("/" + table) ? owner : "owner_id",
          ),
          "eq." + uid,
        );
        if (url.pathname.endsWith("/memory_records")) {
          assert.equal(url.searchParams.get("visibility"), "eq.private");
          assert.equal(
            url.searchParams.get("confirmation_status"),
            "eq.confirmed",
          );
        }
      }
    },
  );
}

test("Android history applies the web lease without leaking storage metadata", async (t) => {
  const expired = new Date(Date.now() - 120000).toISOString();
  const current = new Date().toISOString();
  const rows = [undefined, "completed", "error", undefined].map((prior, i) => ({
    id: crypto.randomUUID(),
    created_at: expired,
    status: "streaming",
    metadata: {
      prior,
      started: i === 3 ? current : expired,
      attempt: "private",
    },
  }));
  fixture(t, () => Response.json(rows));
  const response = await call(
    "messages?conversation_id=" + conv,
    undefined,
    headers,
  );
  const { items } = await response.json();
  assert.deepEqual(
    items.map((row) => row.status),
    ["interrupted", "completed", "error", "streaming"],
  );
  assert.ok(items.every((row) => !("metadata" in row)));
});

test("web and Android consume one saved turn without re-running an action", async (t) => {
  const { POST: webTurn } = await import(
    "../src/app/api/ai/chat/stream/route.ts"
  );
  const key = crypto.randomUUID();
  const saved = {
    conversationId: conv,
    conversationTitle: "Test",
    assistantMessageId: crypto.randomUUID(),
    userMessageId: crypto.randomUUID(),
    text: "One saved response",
    replay: true,
    isNewConversation: false,
  };
  const claims = [];
  fixture(t, (url, opt) => {
    if (url.pathname !== "/rest/v1/rpc/claim_chat_turn")
      return Response.json({}, { status: 404 });
    claims.push(JSON.parse(opt.body));
    return Response.json(saved);
  });
  const web = await webTurn(
    new Request("http://localhost/api/ai/chat/stream", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: ws,
        conversationId: conv,
        message: "Open camera",
        language: "en",
        clientRequestId: key,
      }),
    }),
  );
  assert.equal(web.status, 200);
  const events = await web.text();
  assert.ok(
    events.includes(saved.assistantMessageId) && events.includes(saved.text),
  );
  const android = await call(
    "intelligence/chat",
    {
      conversation_id: conv,
      message: "Open camera",
      language: "en",
      client_message_id: key,
    },
    { ...headers, "X-Account-Id": uid, "X-Idempotency-Key": key },
  );
  assert.equal(android.status, 200);
  const reply = await android.json();
  assert.equal(reply.message_id, saved.assistantMessageId);
  assert.equal(reply.conversation_id, conv);
  assert.equal(reply.reply, saved.text);
  assert.equal(reply.proposed_action, null);
  assert.equal(claims.length, 2);
  assert.equal(claims[0].request_key, key);
  assert.equal(claims[0].ws, ws);
  assert.deepEqual(claims[0], claims[1]);
});
