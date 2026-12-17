import test from "node:test";
import assert from "node:assert/strict";
import { GET } from "../src/app/api/v1/[...path]/route.ts";
import { GET as read, POST as write } from "../src/app/api/consents/route.ts";

test("Room v4 PKCE bootstrap only returns public client settings", async () => {
  const origin = "https://fixture.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_URL = origin;
  const get = () => GET(new Request("http://localhost/api/v1/auth/config"),
    { params: Promise.resolve({ path: ["auth", "config"] }) });
  const jwt = role => "a." + Buffer.from(JSON.stringify({role})).toString("base64url") + ".c";
  for (const secret of ["sb_secret_fixture", jwt("service_role"), jwt("authenticated")]) {
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = secret;
    const r = await get();
    assert.equal(r.status, 503);
    assert.ok(!(await r.text()).includes(secret));
  }
  for (const key of ["sb_publishable_fixture", jwt("anon")]) {
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = key;
    const r = await get();
    assert.deepEqual(await r.json(), { origin, publishable_key: key });
    assert.match(r.headers.get("cache-control"), /no-store/);
  }
});

test("Android consent is bound to the signed-in account and selected workspace", async t => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "fixture";
  const id = crypto.randomUUID(), ws = crypto.randomUUID();
  const headers = { authorization: "Bearer a.b.c", "X-Account-Id": id, "X-Workspace-Id": ws };
  let queries = 0;
  t.mock.method(globalThis, "fetch", async input => {
    const u = new URL(input.url ?? input);
    if (u.pathname === "/auth/v1/user") return Response.json({id, role:"authenticated"});
    queries++;
    if (u.pathname === "/rest/v1/workspaces")
      return Response.json(u.searchParams.get("select") === "type" ? {type:"personal"} : [{id:ws,owner_id:id}]);
    assert.equal(u.pathname, "/rest/v1/consent_records");
    assert.equal(u.searchParams.get("user_id"), "eq." + id);
    assert.equal(u.searchParams.get("workspace_id"), "eq." + ws);
    return Response.json([{granted:u.searchParams.get("consent_scope") !== "eq.notification_cloud_sharing",revoked_at:null}]);
  });
  const url = "http://localhost/api/consents?workspaceId=" + ws;
  for (const name of ["X-Workspace-Id","X-Account-Id"]) {
    const h = {...headers,[name]:crypto.randomUUID()};
    assert.equal((await read(new Request(url,{headers:h}))).status,403);
    assert.equal((await write(new Request(url,{headers:h,method:"POST",body:JSON.stringify({
      workspaceId:ws, consentScope:"memory_learning", granted:true, policyVersion:"1.0"
    })}))).status,403);
  }
  assert.equal(queries,0);
  const r = await read(new Request(url,{headers}));
  assert.deepEqual(await r.json(),{memory:true,evolution:true,notificationCloudSharing:false});
  assert.match(r.headers.get("cache-control"),/no-store/);
});
