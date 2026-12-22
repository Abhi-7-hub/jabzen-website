import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { POST, GET } from "../src/app/api/v1/[...path]/route.ts";
import { GET as fallback } from "../src/app/android/auth/callback/route.ts";
import { GET as callback } from "../src/app/auth/callback/route.ts";

function call(path, payload, access) {
  return (payload ? POST : GET)(
    new Request("http://localhost/api/v1/" + path, {
      method: payload ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        ...(access ? { authorization: "Bearer " + access } : {}),
      },
      body: JSON.stringify(payload),
    }),
    { params: Promise.resolve({ path: path.split("/") }) },
  );
}

test("Android fallback and web callback never reflect codes or provider errors", async () => {
  const response = fallback();
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), "/android/auth/unavailable");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  for (const query of [
    "error=access_denied&error_description=private",
    "code=private&code=second",
    "code=private&sb_flow_id=bad",
  ]) {
    const r = await callback(
      new Request(
        "https://jabzen.com/auth/callback?next=%2F%2Fother.example&" + query,
      ),
    );
    assert.equal(
      r.headers.get("location"),
      "/?authError=callback_failed",
    );
    assert.match(r.headers.get("cache-control"), /no-store/);
  }
});

test("loopback S256, session, refresh and account continuity across login methods", async (t) => {
  const uid = randomUUID(),
    ws = randomUUID();
  const user = {
    id: uid,
    role: "authenticated",
    is_anonymous: false,
    user_metadata: {},
  };
  const access = [
    "{}",
    JSON.stringify({ sub: uid, exp: Math.floor(Date.now() / 1000) + 3600 }),
    "test",
  ]
    .map((s) => Buffer.from(s).toString("base64url"))
    .join(".");
  const grants = new Map(),
    requests = [];
  const digest = (v) => createHash("sha256").update(v).digest("base64url");
  let authStatus = 200;
  let googleEnabled = true;
  let settingsStatus = 200;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    const send = (status, body) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    let text = "";
    for await (const chunk of req) text += chunk;
    requests.push([url.pathname, req.headers.authorization]);
    if (url.pathname === "/auth/v1/settings") {
      assert.equal(req.headers.apikey, "anon-test");
      return send(settingsStatus, { external: { google: googleEnabled } });
    }
    if (url.pathname === "/auth/v1/token") {
      const body = JSON.parse(text);
      if (url.searchParams.get("grant_type") === "pkce") {
        const expected = grants.get(body.auth_code);
        if (!expected || digest(body.code_verifier) !== expected)
          return send(400, { error: "invalid_grant" });
        grants.delete(body.auth_code);
      } else if (
        url.searchParams.get("grant_type") !== "refresh_token" ||
        body.refresh_token !== "refresh"
      )
        return send(400, { error: "invalid_grant" });
      return send(200, {
        access_token: access,
        refresh_token: "refresh",
        expires_in: 3600,
        token_type: "bearer",
        user,
      });
    }
    if (req.headers.authorization !== "Bearer " + access)
      return send(401, { message: "unauthorized" });
    if (url.pathname === "/auth/v1/user")
      return send(
        authStatus,
        authStatus === 200 ? user : { message: "try later" },
      );
    if (
      url.pathname === "/rest/v1/workspaces" &&
      url.searchParams.get("owner_id") === "eq." + uid &&
      url.searchParams.get("workspace_memberships.user_id") === "eq." + uid
    )
      return send(200, [{ id: ws }]);
    return send(404, { message: "unexpected" });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  process.env.NEXT_PUBLIC_SUPABASE_URL = origin;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
  for (const method of ["google", "magic-link"]) {
    const verifier = randomBytes(32).toString("base64url"),
      code = randomUUID();
    const challenge = digest(verifier);
    if (method === "google") {
      googleEnabled = false;
      const disabled = await call("auth/google", { code_challenge: challenge });
      assert.equal(disabled.status, 503);
      assert.equal((await disabled.json()).code, "GOOGLE_PROVIDER_DISABLED");
      googleEnabled = true;
      settingsStatus = 429;
      assert.equal((await call("auth/google", { code_challenge: challenge })).status, 429);
      settingsStatus = 200;
      const r = await call("auth/google", { code_challenge: challenge });
      assert.equal(r.status, 200);
      const u = new URL((await r.json()).authorization_url);
      assert.equal(u.origin, origin);
      assert.equal(u.pathname, "/auth/v1/authorize");
      assert.equal(u.searchParams.get("provider"), "google");
      assert.equal(u.searchParams.get("code_challenge_method"), "s256");
      assert.equal(
        u.searchParams.get("redirect_to"),
        "https://jabzen.com/android/auth/callback",
      );
      assert.equal(u.searchParams.get("code_challenge"), challenge);
      assert.equal(
        (
          await call("auth/google", {
            code_challenge: challenge,
            redirect_to: "https://other.example",
          })
        ).status,
        400,
      );
    }
    grants.set(code, challenge);
    const proof = { code, code_verifier: verifier };
    assert.equal(
      (await call("auth/exchange", { code, code_verifier: "x".repeat(43) }))
        .status,
      401,
    );
    const response = await call("auth/exchange", proof, "unrelated");
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /no-store/);
    const tokens = await response.json();
    assert.equal(tokens.user_id, uid);
    assert.equal(tokens.workspace_id, ws);
    assert.equal((await call("auth/exchange", proof)).status, 401);
    const refresh = await call("auth/refresh", {
      refresh_token: tokens.refresh_token,
    });
    assert.equal(refresh.status, 200);
    const session = await call(
      "session",
      undefined,
      (await refresh.json()).access_token,
    );
    assert.deepEqual(await session.json(), { user_id: uid, workspace_id: ws });
  }
  assert.ok(requests.every(([, value]) => value !== "Bearer unrelated"));
  authStatus = 429;
  assert.equal((await call("session", undefined, access)).status, 429);
});
