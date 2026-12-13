import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
const {
  NEXT_PUBLIC_SUPABASE_URL: url,
  JABZEN_TEST_BASE_URL: base,
  SUPABASE_SERVICE_ROLE_KEY: key,
} = process.env;
for (const host of [url, base])
  assert.equal(new URL(host).hostname, "127.0.0.1");
const admin = createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const email = crypto.randomUUID() + "@example.com",
  password = crypto.randomUUID() + "!Aa";
let token;
async function call(
  path,
  status,
  body,
  headers = {},
  method = body ? "POST" : "GET",
) {
  const r = await fetch(base + "/api/v1/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(r.status, status, path + " " + r.status);
  if (status === 204) return;
  if (r.headers.get("content-type").includes("event-stream")) return r.text();
  const data = await r.json();
  if (status >= 400) assert.ok(data.code && data.message && data.request_id);
  return data;
}
const created = await admin.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
});
assert.ifError(created.error);
try {
  assert.equal((await call("health", 200)).streaming_supported, true);
  await call("workspace/sync", 401);
  await call("auth/login", 401, { email, password: "incorrect" });
  const login = await call("auth/login", 200, { email, password });
  assert.equal(login.user_id, created.data.user.id);
  const refresh = await call("auth/refresh", 200, {
    refresh_token: login.refresh_token,
  });
  assert.equal(login.workspace_id, refresh.workspace_id);
  token = refresh.access_token;
  assert.ok(token);
  assert.deepEqual(await call("session", 200), {
    user_id: login.user_id,
    workspace_id: login.workspace_id,
  });
  await call("session", 401, undefined, { Authorization: "Bearer invalid" });
  console.log("Health, bearer enforcement, login and refresh passed");
  const id = crypto.randomUUID();
  const chat = {
    message: "open camera",
    client_message_id: id,
    language: "en",
    conversation_id: "primary",
    stream: true,
  };
  const headers = { "X-Idempotency-Key": id };
  const stream = await call("intelligence/chat", 200, chat, headers);
  assert.match(stream, /data: \[DONE\]/);
  const frames = stream
    .split("\n")
    .filter((l) => l.startsWith("data: {"))
    .map((l) => JSON.parse(l.slice(6)));
  const final = frames.at(-1).final_response;
  assert.equal(final.reply, frames.map((f) => f.delta).join(""));
  assert.equal(final.proposed_action.type, "OPEN_CAMERA");
  const replay = await call("intelligence/chat", 200, {
    ...chat,
    stream: false,
  });
  assert.equal(replay.message_id, final.message_id);
  assert.equal(replay.proposed_action, null);
  await call("intelligence/chat", 409, { ...chat, message: "other" }, headers);
  await call("intelligence/chat", 409, chat, {
    "X-Idempotency-Key": "different",
  });
  for (const [language, message] of [
    ["hi", "नमस्ते"],
    ["hinglish", "kaise ho?"],
  ]) {
    const response = await call("intelligence/chat", 200, {
      language,
      message,
      client_message_id: crypto.randomUUID(),
    });
    assert.equal(response.conversation_id, final.conversation_id);
    assert.ok(response.reply);
  }
  console.log("Primary conversation, SSE, JSON, replay and 409 passed");
  // Run with the isolated slow provider fixture so cancellation precedes the final frame.
  const interrupted = {
    ...chat,
    message: "Test stream cancellation",
    client_message_id: crypto.randomUUID(),
  };
  const abort = new AbortController();
  const partial = await fetch(base + "/api/v1/intelligence/chat", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(interrupted),
    signal: abort.signal,
  });
  assert.equal(partial.status, 200);
  const reader = partial.body.getReader();
  const firstChunk = new TextDecoder().decode((await reader.read()).value);
  assert.match(firstChunk, /"done":false/);
  assert.ok(!firstChunk.includes("final_response"));
  abort.abort();
  let slot;
  for (let i = 0; i < 50; i++) {
    const { data } = await admin
      .from("conversation_messages")
      .select("id,status")
      .eq("user_id", login.user_id)
      .eq("client_request_id", "asst-" + interrupted.client_message_id)
      .single();
    if (data?.status === "interrupted") {
      slot = data.id;
      break;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.ok(slot, "Cancelled Android turn was not persisted as interrupted");
  await call("intelligence/chat", 409, { ...interrupted, language: "hi" });
  const resumed = await call("intelligence/chat", 200, {
    ...interrupted,
    stream: false,
  });
  assert.equal(resumed.message_id, slot);
  console.log("Android disconnect and retry in the same assistant slot passed");
  const report = {
    action_id: crypto.randomUUID(),
    status: "VERIFIED",
    action_type: "OPEN_CAMERA",
    verification_message: "Opened",
    executed_at: Date.now(),
  };
  await call("actions/verify", 204, report);
  await call("actions/verify", 204, report);
  await call("actions/verify", 400, { ...report, action_type: "ARBITRARY" });
  await call("learning/feedback", 204, {
    message_id: final.message_id,
    positive: true,
  });
  await call("learning/feedback", 404, {
    message_id: crypto.randomUUID(),
    positive: true,
  });
  console.log("Action reports and feedback passed");
  await call("workspace/sync?since=-1", 400);
  const api = async (path, body) =>
    fetch(base + path, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  const dna = await call("dna/profile", 200);
  const updated = await call(
    "dna/profile",
    200,
    { ...dna, warmth: 0.85, updated_at: Date.now() },
    {},
    "PUT",
  );
  assert.deepEqual(await call("dna/profile", 200), updated);
  await call(
    "dna/profile",
    409,
    { ...dna, warmth: 0.32, updated_at: 1 },
    {},
    "PUT",
  );
  const otherEmail = crypto.randomUUID() + "@example.com";
  const other = await admin.auth.admin.createUser({
    email: otherEmail,
    password,
    email_confirm: true,
  });
  assert.ifError(other.error);
  try {
    const otherLogin = await call("auth/login", 200, {
      email: otherEmail,
      password,
    });
    const otherAuth = { Authorization: "Bearer " + otherLogin.access_token };
    await call(
      "learning/feedback",
      404,
      { message_id: final.message_id, positive: true },
      otherAuth,
    );
    await call(
      "intelligence/chat",
      404,
      {
        ...chat,
        conversation_id: final.conversation_id,
        client_message_id: crypto.randomUUID(),
      },
      otherAuth,
    );
    assert.notEqual(
      (await call("dna/profile", 200, undefined, otherAuth)).warmth,
      updated.warmth,
    );
    const mem = {
      id: crypto.randomUUID(),
      category: "Preference",
      content: "I prefer midnight blue",
      updated_at: Date.now(),
    };
    await call("memory/semantic", 403, mem);
    assert.equal(
      (
        await api("/api/consents", {
          workspaceId: login.workspace_id,
          consentScope: "memory_learning",
          granted: true,
        })
      ).status,
      201,
    );
    for (const type of ["MEMORY", "TASK", "GOAL", "REMINDER", "RELATIONSHIP"]) {
      const memory = type === "MEMORY";
      const push = memory ? "memory/semantic" : "workspace/items";
      const pull = memory ? push : "workspace/sync";
      const item = memory
        ? mem
        : {
            type,
            id: crypto.randomUUID(),
            title: "Test",
            details: "Details",
            updated_at: Date.now(),
          };
      const first = await call(push, 200, item);
      assert.equal(first.revision, 1);
      assert.ok(
        !(await call(pull, 200, undefined, otherAuth)).some(
          (x) => x.id === item.id,
        ),
      );
      await call(push, 409, { ...first, deleted: true }, otherAuth);
      assert.deepEqual(await call(push, 200, item), first);
      const edit = {
        ...first,
        ...(memory ? { content: "I prefer purple" } : { title: "Changed" }),
      };
      let next;
      if (type === "TASK") {
        const race = await Promise.all(
          [edit, { ...edit, title: "Concurrent" }].map((x) =>
            api("/api/v1/workspace/items", x),
          ),
        );
        assert.deepEqual(race.map((x) => x.status).sort(), [200, 409]);
        next = await race.find((x) => x.ok).json();
      } else next = await call(push, 200, edit);
      assert.equal(next.revision, 2);
      await call(push, 409, { ...first, revision: 1 });
      assert.deepEqual(
        (await call(pull + "?since=" + first.updated_at, 200)).find(
          (x) => x.id === item.id,
        ),
        next,
      );
      const deleted = await call(push, 200, { ...next, deleted: true });
      assert.deepEqual(
        await call(push, 200, { ...next, deleted: true }),
        deleted,
      );
      assert.equal(deleted.deleted, true);
      assert.equal(deleted.revision, 3);
      assert.equal(memory ? deleted.content : deleted.title, "");
      assert.deepEqual(
        (await call(pull, 200)).find((x) => x.id === item.id),
        deleted,
      );
      assert.ok(
        !(await call(pull, 200, undefined, otherAuth)).some(
          (x) => x.id === item.id,
        ),
      );
      await call(push, 409, item);
      console.log(
        type,
        "revision, conflict, deletion and resurrection guard passed",
      );
    }
  } finally {
    assert.ifError(
      (await admin.auth.admin.deleteUser(other.data.user.id)).error,
    );
  }
} finally {
  assert.ifError(
    (await admin.auth.admin.deleteUser(created.data.user.id)).error,
  );
}
