import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function readProjectFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("0006_phase5_conversations_hardening.sql is non-destructive, idempotent, and hardens triggers/dedup", () => {
  const sql006 = readProjectFile("supabase/migrations/0006_phase5_conversations_hardening.sql");
  const sqlNoComments = sql006.replace(/--.*$/gm, "");

  assert.doesNotMatch(sqlNoComments, /\bDROP\s+TABLE\b/i);
  assert.doesNotMatch(sqlNoComments, /\bTRUNCATE\b/i);
  assert.match(sql006, /idx_conv_messages_dedup/);
  assert.match(sql006, /CHECK \(status IN \('streaming', 'completed', 'interrupted', 'error'\)\)/);
  assert.match(sql006, /private\.bump_conversation_updated_at\(\)/);
  assert.match(sql006, /SET search_path = ''/);
  assert.match(sql006, /REVOKE ALL ON FUNCTION private\.bump_conversation_updated_at\(\) FROM PUBLIC, anon, authenticated/);
});

test("All Phase 5 conversation and streaming API routes enforce auth and workspace ownership", () => {
  const routes = [
    "src/app/api/conversations/route.ts",
    "src/app/api/conversations/[id]/route.ts",
    "src/app/api/ai/chat/stream/route.ts",
  ];

  for (const r of routes) {
    const src = readProjectFile(r);
    assert.match(src, /requireAuthenticatedContext/, `${r} must require verified auth`);
    assert.match(src, /requireWorkspaceMembership/, `${r} must enforce workspace membership`);
    assert.match(src, /auth\.user\.id/, `${r} must scope to authenticated user_id`);
  }
});

test("Context builder enforces workspace isolation, token budgeting, and untrusted memory fencing", () => {
  const ctxSrc = readProjectFile("src/lib/ai/context-builder.ts");
  const retSrc = readProjectFile("src/lib/ai/memory-retrieval.ts");
  assert.match(ctxSrc, /\.eq\("workspace_id", workspaceId\)/);
  assert.match(retSrc, /\.neq\("confirmation_status", "rejected"\)/);
  assert.match(ctxSrc, /MEMORY_TOKEN_BUDGET = (?:600|750)/);
  assert.match(ctxSrc, /HISTORY_TOKEN_BUDGET = 2800/);
  assert.match(ctxSrc, /trust="untrusted_data"/);
  assert.match(ctxSrc, /\[redacted-tag\]/);

  const cogSrc = readProjectFile("src/lib/ai/cognitive-pipeline.ts");
  assert.match(cogSrc, /is untrusted reference data ONLY/);
});

test("Markdown renderer never uses dangerouslySetInnerHTML and enforces URL allowlist", () => {
  const mdSrc = readProjectFile("src/components/workspace/MarkdownMessage.tsx");
  assert.doesNotMatch(mdSrc, /dangerouslySetInnerHTML/);
  assert.match(mdSrc, /u\.protocol === "https:" \|\| u\.protocol === "http:" \|\| u\.protocol === "mailto:"/);
});

test("Silent monochrome homepage restriction remains intact in Phase 5", () => {
  const pageSrc = readProjectFile("src/app/page.tsx");
  const uniSrc = readProjectFile("src/components/cosmos/JabzenUniverse.tsx");
  assert.match(pageSrc, /JabzenUniverse/);
  assert.doesNotMatch(uniSrc, /<GalaxyCanvas/);
  assert.match(uniSrc, /<main className="relative bg-white/);
  assert.match(uniSrc, /<LivingCore/);
});
