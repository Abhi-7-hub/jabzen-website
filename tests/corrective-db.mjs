import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite/vector";

test("authenticated transaction boundaries with all repository migrations", async (t) => {
  const db = new PGlite({ extensions: { vector } });
  t.after(() => db.close());
  const actor = crypto.randomUUID();
  await db.exec(`create role authenticated; create role anon; create role service_role;
 create schema auth; grant usage on schema auth to authenticated;
 create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.actor')::uuid $$;
 set app.actor='${actor}';`);
  for (const file of readdirSync("supabase/migrations")
    .sort()
    .filter((f) => f.endsWith(".sql"))) {
    // gen_random_uuid is built into Postgres. PGlite doesn't ship pgcrypto.
    await db.exec(
      readFileSync("supabase/migrations/" + file, "utf8").replace(
        'CREATE EXTENSION IF NOT EXISTS "pgcrypto";',
        "",
      ),
    );
  }
  await db.exec(readFileSync("docs/proposals/0010_android_sync.sql", "utf8"));
  const one = async (sql, args = []) => (await db.query(sql, args)).rows[0];
  await db.exec(`insert into auth.users(id) values ('${actor}'); set role authenticated`);
  const ws = (await one("select id from workspaces limit 1")).id;
  const task = crypto.randomUUID();
  const insertTask = () => one(
    "insert into tasks(id,workspace_id,created_by,title) values ($1,$2,$3,'sync') returning sync_revision",
    [task, ws, actor],
  );
  assert.equal(Number((await insertTask()).sync_revision), 1);
  assert.equal(Number((await one("update tasks set title='edited' where id=$1 returning sync_revision", [task])).sync_revision), 2);
  assert.equal(await one("update tasks set title='stale' where id=$1 and sync_revision=1 returning id", [task]), undefined);
  await db.query("delete from tasks where id=$1", [task]);
  assert.equal(Number((await one("select sync_revision from sync_tombstones where id=$1", [task])).sync_revision), 3);
  await assert.rejects(insertTask(), /Deleted record/);
  const claim = async (msg = "hello", conv = null, retry = null, key = "test") =>
    (
      await one("select claim_chat_turn($1,$2,$3,$4,$5,$6,$7) as turn", [
        ws,
        conv,
        key,
        msg,
        "auto",
        "hello",
        retry,
      ])
    ).turn;
  const [first, dup] = await Promise.all([claim(), claim()]);
  assert.equal(dup.conflict, true);
  assert.equal((await one("select count(*)::int n from conversations")).n, 1);
  assert.equal((await one("select count(*)::int n from conversation_messages")).n, 2);
  assert.equal((await claim("changed")).conflict, true);
  await db.exec(
    "update conversation_messages set status='completed',content='answer' where role='assistant'",
  );
  assert.equal((await claim()).text, "answer");
  const retry = (msg) => claim(msg, first.conversationId, first.assistantMessageId, null);
  assert.equal((await retry("unrelated")).conflict, true);
  assert.equal((await retry("hello")).text, "answer");
  assert.equal((await retry("hello")).conflict, true);
  await db.exec(
    "update conversation_messages set metadata=jsonb_set(metadata,'{started}',to_jsonb(now()-interval '2 minutes')) where role='assistant'",
  );
  const recovered = await retry("hello");
  assert.equal(recovered.text, "answer");
  assert.equal(recovered.prior, "completed");
  assert.ok(recovered.attempt);
  const patch = { response_length: "concise" };
  const propose = async () =>
    (
      await one(
        `insert into evolution_proposals(user_id,workspace_id,version_tag,title,problem_observed,supporting_evidence,proposed_change,expected_benefit,config_patch) values(auth.uid(),$1,'v','a','b','c','d','e',$2) returning id`,
        [ws, patch],
      )
    ).id;
  const id = await propose(),
    other = await propose();
  const transition = async (op, target = id) =>
    (await one("select (transition_evolution($1,$2,$3,$4,null)).status", [ws, target, op, patch]))
      .status;
  const prefs = () => one("select response_length,friendliness from user_preferences");
  assert.equal(await transition("approve_apply"), "active");
  await assert.rejects(transition("approve_apply"));
  assert.equal((await prefs()).response_length, "concise");
  await assert.rejects(transition("reject"));
  await assert.rejects(transition("approve_apply", other));
  await db.exec("update user_preferences set response_length='detailed',friendliness='direct'");
  await assert.rejects(transition("rollback"));
  assert.equal((await prefs()).response_length, "detailed");
  await db.exec("update user_preferences set response_length='concise'");
  assert.equal(await transition("rollback"), "rolled_back");
  assert.deepEqual(await prefs(), { response_length: "balanced", friendliness: "direct" });
  await db.exec("reset role; revoke insert on audit_logs from authenticated; set role authenticated");
  await assert.rejects(transition("approve_apply", other));
  assert.equal((await prefs()).response_length, "balanced");
  assert.equal(
    (await one("select status from evolution_proposals where id=$1", [other])).status,
    "proposed",
  );
  await db.exec("set app.actor='" + crypto.randomUUID() + "'");
  await assert.rejects(retry("hello"));
  await assert.rejects(transition("approve_apply", other));
});
