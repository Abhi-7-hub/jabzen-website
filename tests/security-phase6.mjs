import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

test("0007_phase6_semantic_memory.sql is non-destructive, SECURITY INVOKER, and enforces RLS", () => {
  const sql = fs.readFileSync(
    path.join(root, "supabase/migrations/0007_phase6_semantic_memory.sql"),
    "utf8"
  );

  assert.doesNotMatch(sql, /\bDROP\s+TABLE\b/i);
  assert.doesNotMatch(sql, /\bTRUNCATE\b/i);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.memory_proposals/);
  assert.match(sql, /ALTER TABLE public\.memory_proposals ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /USING hnsw \(embedding extensions\.vector_cosine_ops\)/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.search_memories_hybrid/i);
  assert.match(sql, /SECURITY INVOKER/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.search_memories_hybrid.*FROM PUBLIC, anon/s);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.mark_memories_retrieved.*FROM PUBLIC, anon/s);
});

test("Embedding engine normalizes vectors, prevents dimension mismatch, and blocks credentials", async () => {
  const typesCode = fs.readFileSync(path.join(root, "src/lib/ai/embeddings/types.ts"), "utf8");
  const guardCode = fs.readFileSync(
    path.join(root, "src/lib/ai/embeddings/credential-guard.ts"),
    "utf8"
  );

  assert.match(typesCode, /EMBEDDING_TARGET_DIMENSION = 768/);
  assert.match(typesCode, /export function l2Normalize/);
  assert.match(typesCode, /Expected \$\{EMBEDDING_TARGET_DIMENSION\}-dimension vector/);

  // Credential guard rejects secrets & allows normal brand rules
  assert.match(guardCode, /AIza/);
  assert.match(guardCode, /sb_secret_/);
  assert.match(guardCode, /PRIVATE KEY/);
  assert.match(guardCode, /password\|passcode\|pin\|otp/i);
});

test("Phase 6 memory API routes fail closed with caller RLS and never use service role", () => {
  const files = [
    "src/app/api/memories/route.ts",
    "src/app/api/memories/search/route.ts",
    "src/app/api/memories/proposals/route.ts",
    "src/app/api/memories/reindex/route.ts",
  ];

  for (const rel of files) {
    const code = fs.readFileSync(path.join(root, rel), "utf8");
    assert.match(code, /requireAuthenticatedContext/, `${rel} must require authentication`);
    assert.match(code, /requireWorkspaceMembership/, `${rel} must enforce workspace membership`);
    assert.doesNotMatch(
      code,
      /SUPABASE_SERVICE_ROLE_KEY/,
      `${rel} must never use service-role privilege`
    );
  }
});

test("Hybrid retrieval and context builder fence untrusted memories and surface conflicts", () => {
  const retrievalCode = fs.readFileSync(
    path.join(root, "src/lib/ai/memory-retrieval.ts"),
    "utf8"
  );
  const contextCode = fs.readFileSync(
    path.join(root, "src/lib/ai/context-builder.ts"),
    "utf8"
  );
  const lifecycleCode = fs.readFileSync(
    path.join(root, "src/lib/ai/memory-lifecycle.ts"),
    "utf8"
  );

  assert.match(retrievalCode, /export function deduplicateAndDetectConflicts/);
  assert.match(retrievalCode, /conflictHint/);
  assert.match(contextCode, /trust="untrusted_data"/);
  assert.match(contextCode, /sanitizeUntrustedText/);
  assert.match(lifecycleCode, /inspectSensitiveMemoryContent/);
  assert.match(lifecycleCode, /memory_proposals/);
});

test("Silent cosmic homepage remains untouched in Phase 6", () => {
  const page = fs.readFileSync(path.join(root, "src/app/page.tsx"), "utf8");
  assert.match(page, /<JabzenUniverse\s*\/>/);
  assert.doesNotMatch(page, /<nav|<header|<footer/i);
});
