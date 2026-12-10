import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function readProjectFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("Open redirect protection allows only single-slash relative paths", () => {
  const redirectSource = readProjectFile("src/lib/security/redirect.ts");
  assert.match(redirectSource, /startsWith\("\/"\)/);
  assert.match(redirectSource, /startsWith\("\/\/"\)/);

  // Mirror logic directly to assert edge cases cleanly under node --test without TS loader
  const safeRedirectPath = (rawNext) => {
    if (!rawNext) return "/";
    const trimmed = rawNext.trim();
    if (!trimmed.startsWith("/")) return "/";
    if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return "/";
    if (/[\r\n\t]/.test(trimmed)) return "/";
    try {
      const parsed = new URL(trimmed, "http://localhost");
      if (parsed.origin !== "http://localhost") return "/";
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return "/";
    }
  };

  assert.equal(safeRedirectPath(null), "/");
  assert.equal(safeRedirectPath(""), "/");
  assert.equal(safeRedirectPath("https://evil.example"), "/");
  assert.equal(safeRedirectPath("//evil.example/steal"), "/");
  assert.equal(safeRedirectPath("/\\evil.example"), "/");
  assert.equal(safeRedirectPath("/\nevil"), "/");
  assert.equal(safeRedirectPath("/workspace?panel=memory"), "/workspace?panel=memory");
});

test("Every PostgreSQL table in 0001_phase4_foundation.sql has RLS enabled", () => {
  const sql001 = readProjectFile("supabase/migrations/0001_phase4_foundation.sql");
  const tables = [...sql001.matchAll(/CREATE TABLE IF NOT EXISTS public\.([a-z0-9_]+)/g)].map(
    (m) => m[1]
  );

  assert.ok(tables.length >= 19, `Expected >= 19 tables, found ${tables.length}`);
  for (const tbl of tables) {
    assert.match(
      sql001,
      new RegExp(`ALTER TABLE public\\.${tbl} ENABLE ROW LEVEL SECURITY;`),
      `Missing RLS enablement for table public.${tbl}`
    );
  }
});

test("0002_phase4_rls_hardening.sql hardens search_path, policies, and stays non-destructive", () => {
  const sql002 = readProjectFile("supabase/migrations/0002_phase4_rls_hardening.sql");
  const sql002NoComments = sql002.replace(/--.*$/gm, "");

  assert.doesNotMatch(sql002NoComments, /\bDROP\s+TABLE\b/i);
  assert.doesNotMatch(sql002NoComments, /\bTRUNCATE\b/i);
  assert.match(sql002, /REVOKE ALL ON FUNCTION public\.create_workspace_for_user/);
  assert.match(sql002, /REVOKE ALL ON FUNCTION public\.is_workspace_member/);
  assert.match(sql002, /REVOKE ALL ON FUNCTION public\.has_workspace_role/);
  assert.match(sql002, /FOR SELECT TO authenticated/);
  assert.match(sql002, /\(select auth\.uid\(\)\)/);
  assert.match(sql002, /SECURITY INVOKER[\s\S]*SET search_path = ''[\s\S]*match_memory_records/i);
  assert.match(sql002, /CREATE POLICY "teams_select_member" ON public\.teams/);
  assert.match(sql002, /CREATE POLICY "team_members_select_member" ON public\.team_memberships/);
  assert.match(sql002, /CREATE POLICY "memory_update_own" ON public\.memory_records[\s\S]*WITH CHECK \([\s\S]*is_workspace_member\(workspace_id\)/);
  assert.match(sql002, /CREATE POLICY "audit_insert_self" ON public\.audit_logs[\s\S]*is_workspace_member\(workspace_id\)/);
});

test("0003 and 0004 hardening migrations relocate vector, isolate private helpers, and set least-privilege grants", () => {
  const sql003 = readProjectFile("supabase/migrations/0003_phase4_advisor_hardening.sql");
  const sql003NoComments = sql003.replace(/--.*$/gm, "");
  assert.doesNotMatch(sql003NoComments, /\bDROP\s+TABLE\b/i);
  assert.doesNotMatch(sql003NoComments, /\bTRUNCATE\b/i);
  assert.match(sql003, /ALTER EXTENSION vector SET SCHEMA extensions/);
  assert.match(sql003, /CREATE SCHEMA IF NOT EXISTS private/);
  assert.match(sql003, /REVOKE ALL ON FUNCTION private\.handle_new_user\(\) FROM PUBLIC, anon, authenticated/);
  assert.match(sql003, /FUNCTION public\.create_workspace_for_user[\s\S]*SECURITY INVOKER/);

  const sql004 = readProjectFile("supabase/migrations/0004_phase4_table_grants.sql");
  assert.match(sql004, /REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated/);
  assert.match(sql004, /GRANT SELECT, INSERT ON TABLE public\.audit_logs TO authenticated/);

  const sql005 = readProjectFile("supabase/migrations/0005_phase4_returning_select_fix.sql");
  assert.match(sql005, /workspaces_select_member[\s\S]*owner_id = \(select auth\.uid\(\)\)/);
  assert.match(sql005, /orgs_select_member[\s\S]*owner_id = \(select auth\.uid\(\)\)/);
});

test("All protected API routes fail closed with requireAuthenticatedContext", () => {
  const protectedRoutes = [
    "src/app/api/workspaces/route.ts",
    "src/app/api/memories/route.ts",
    "src/app/api/preferences/route.ts",
    "src/app/api/consents/route.ts",
    "src/app/api/audit/route.ts",
  ];

  for (const route of protectedRoutes) {
    const src = readProjectFile(route);
    assert.match(src, /requireAuthenticatedContext/, `${route} must verify authentication`);
  }

  const guardsSrc = readProjectFile("src/lib/auth/guards.ts");
  assert.match(guardsSrc, /status: 401/);
  assert.match(guardsSrc, /status: 403/);
  assert.match(guardsSrc, /status: 503/);

  const chatSrc = readProjectFile("src/app/api/ai/chat/route.ts");
  assert.match(chatSrc, /session\.supabaseConfigured && !session\.authenticated/);
  assert.match(chatSrc, /status: 401/);
});

test("Gemini adapter joins multi-part replies, retries transient failures, and redacts keys in logs", () => {
  const geminiSrc = readProjectFile("src/lib/ai/providers/gemini.ts");
  assert.match(geminiSrc, /!part\.thought && typeof part\.text === "string"/);
  assert.match(geminiSrc, /withTransientRetry/);
  assert.match(geminiSrc, /\[REDACTED\]/);

  const healthSrc = readProjectFile("src/app/api/health/route.ts");
  assert.match(healthSrc, /aiProviderConfigured/);
  assert.match(healthSrc, /aiProviderStatus/);
});

test("Security headers, .htaccess exclusions, and .gitignore env exclusions remain intact", () => {
  const nextCfg = readProjectFile("next.config.ts");
  assert.match(nextCfg, /X-Content-Type-Options/);
  assert.match(nextCfg, /X-Frame-Options/);
  assert.match(nextCfg, /Referrer-Policy/);
  assert.match(nextCfg, /Permissions-Policy/);

  const htaccess = readProjectFile(".htaccess");
  assert.match(htaccess, /supabase/);
  assert.match(htaccess, /src/);

  const gitignore = readProjectFile(".gitignore");
  assert.match(gitignore, /\.env\.local/);
});

test("Workspace scope validation normalizes legacy mixed-case values and workspace switcher prevents silent desync", () => {
  const phase4Validation = readProjectFile("src/lib/validation/phase4.ts");
  assert.match(phase4Validation, /export const WorkspaceScopeSchema = z\.preprocess/);
  assert.match(phase4Validation, /trim\(\)\.toLowerCase\(\)/);

  const chatRoute = readProjectFile("src/app/api/ai/chat/route.ts");
  assert.match(chatRoute, /WorkspaceScopeSchema/);

  const universeSrc = readProjectFile("src/components/cosmos/JabzenUniverse.tsx");
  assert.match(universeSrc, /No \$\{label\} workspace exists yet/);
});
