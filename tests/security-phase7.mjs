import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

test("0008_phase7_digital_dna.sql enforces RLS, least-privilege grants, and blocks Core DNA patches", () => {
  const sql = fs.readFileSync(
    path.join(root, "supabase/migrations/0008_phase7_digital_dna.sql"),
    "utf8"
  );

  assert.doesNotMatch(sql, /\bDROP\s+TABLE\b/i);
  assert.doesNotMatch(sql, /\bTRUNCATE\b/i);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.experience_events/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.evolution_proposals/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.evaluation_runs/);
  assert.match(sql, /ALTER TABLE public\.experience_events ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /ALTER TABLE public\.evolution_proposals ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /ALTER TABLE public\.evaluation_runs ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /NOT \(config_patch \? 'core_dna'\)/);
  assert.match(sql, /NOT \(config_patch \? 'safety_dna'\)/);
  assert.match(sql, /evolution_autonomy_level BETWEEN 0 AND 2/);
  assert.match(sql, /REVOKE ALL ON TABLE public\.evolution_proposals FROM PUBLIC, anon/);
});

test("Constitution engine enforces immutable Core/Safety DNA, precedence, and rejects invalid patches", () => {
  const constitutionCode = fs.readFileSync(
    path.join(root, "src/lib/dna/constitution.ts"),
    "utf8"
  );
  const dnaTypes = fs.readFileSync(path.join(root, "src/lib/dna/types.ts"), "utf8");

  assert.match(constitutionCode, /deepFreeze/);
  assert.match(constitutionCode, /verifyConstitutionIntegrity/);
  assert.match(constitutionCode, /validateEvolutionPatchPolicy/);
  assert.match(constitutionCode, /FORBIDDEN_EVOLUTION_PATCH_KEYS/);
  assert.match(dnaTypes, /DigitalDnaConstitutionSchema/);
  assert.match(dnaTypes, /neverExposeHiddenChainOfThought: z\.literal\(true\)/);
  assert.match(dnaTypes, /forbidsPsychologicalDiagnosis: z\.literal\(true\)/);
  assert.match(dnaTypes, /takesPrecedenceOverPersonalization: z\.literal\(true\)/);
});

test("Phase 7 API routes enforce fail-closed authentication and caller RLS without service-role bypass", () => {
  const routes = [
    "src/app/api/constitution/route.ts",
    "src/app/api/experience/route.ts",
    "src/app/api/evolution/route.ts",
  ];

  for (const rel of routes) {
    const src = fs.readFileSync(path.join(root, rel), "utf8");
    assert.match(src, /requireAuthenticatedContext/, `${rel} must fail closed for unauth`);
    assert.doesNotMatch(src, /SUPABASE_SERVICE_ROLE_KEY/, `${rel} must never use service role`);
  }

  for (const wsRoute of ["src/app/api/experience/route.ts", "src/app/api/evolution/route.ts"]) {
    const src = fs.readFileSync(path.join(root, wsRoute), "utf8");
    assert.match(src, /requireWorkspaceMembership/, `${wsRoute} must verify workspace membership`);
  }
});

test("Capability Registry and Cognitive Pipeline enforce honesty on planned external integrations", () => {
  const capCode = fs.readFileSync(path.join(root, "src/lib/capabilities/registry.ts"), "utf8");
  const cogCode = fs.readFileSync(path.join(root, "src/lib/ai/cognitive-pipeline.ts"), "utf8");

  assert.match(capCode, /buildLiveCapabilityRegistry/);
  assert.match(capCode, /detectRequestedUnavailableCapability/);
  assert.match(capCode, /no scraping, automation abuse, or CAPTCHA bypass permitted/i);
  assert.match(cogCode, /Unavailable External Action Guard/);
  assert.match(cogCode, /NEVER claim to have sent an email, published a social post/);
  assert.match(cogCode, /Instruction Precedence \(Highest -> Lowest\)/);
});

test("Silent monochrome homepage remains strictly minimal in Phase 7", () => {
  const page = fs.readFileSync(path.join(root, "src/app/page.tsx"), "utf8");
  const uni = fs.readFileSync(path.join(root, "src/components/cosmos/JabzenUniverse.tsx"), "utf8");
  assert.match(page, /<JabzenUniverse\s*\/>/);
  assert.doesNotMatch(page, /<nav|<header|<footer/i);
  assert.doesNotMatch(uni, /<GalaxyCanvas/);
  assert.match(uni, /<main className="relative bg-white/);
  assert.match(uni, /<LivingCore/);
  const core = fs.readFileSync(path.join(root, "src/components/cosmos/LivingCore.tsx"), "utf8");
  assert.match(core, /className="twin-core"/);
  assert.match(core, /onDoubleClick=\{handleDoubleClick\}/);
  assert.match(core, /onKeyDown=\{handleKeyDown\}/);
  const css = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf8");
  assert.ok(css.includes("/brand/jabzen-ai-logo.svg"));
  assert.ok(css.includes("prefers-reduced-motion"));
});

test("Gemini adapter prevents mid-stream truncation, email drafts are allowed, and creator identity is server-verified", () => {
  const gemini = fs.readFileSync(path.join(root, "src/lib/ai/providers/gemini.ts"), "utf8");
  assert.match(gemini, /DEFAULT_MAX_OUTPUT_TOKENS\s*=\s*4096/);
  assert.match(gemini, /thinkingBudget:\s*DEFAULT_THINKING_BUDGET/);
  assert.match(gemini, /sseBuffer \+= decoder\.decode\(\)/);

  const registry = fs.readFileSync(path.join(root, "src/lib/capabilities/registry.ts"), "utf8");
  assert.doesNotMatch(registry, /\(\?:send\|draft\|check\|read\)/);

  const constitution = fs.readFileSync(path.join(root, "src/lib/dna/constitution.ts"), "utf8");
  assert.match(constitution, /Abhishek Pratap Singh/);

  const cog = fs.readFileSync(path.join(root, "src/lib/ai/cognitive-pipeline.ts"), "utf8");
  assert.match(cog, /<verified_session_identity trust="server_verified">/);
  assert.match(cog, /JABZEN_CREATOR_USER_ID/);
  assert.match(cog, /timingSafeEqual/);
  assert.doesNotMatch(cog, /displayName=/);
  assert.doesNotMatch(cog, /email=/);
  assert.match(cog, /Complete Writing & Email Drafting Rule/);

  const streamRoute = fs.readFileSync(path.join(root, "src/app/api/ai/chat/stream/route.ts"), "utf8");
  assert.match(streamRoute, /const finalStatus = wasAborted \|\| isTruncated \? "interrupted" : "completed"/);
  assert.match(streamRoute, /\bafter\(/);
});

test("Phase 7 stabilization fixes harden env resilience, middleware speed, consent scoping, search scaling, and rollback state", () => {
  const envSrc = fs.readFileSync(path.join(root, "src/lib/env.ts"), "utf8");
  assert.match(envSrc, /export function parseServerEnv/);
  assert.doesNotMatch(envSrc, /if\s*\(!parsed\.success\)\s*\{\s*return ServerEnvSchema\.parse\(\{\}\)/);

  const mwSrc = fs.readFileSync(path.join(root, "src/middleware.ts"), "utf8");
  assert.match(mwSrc, /\(\?!api\/\|/);

  const ctxSrc = fs.readFileSync(path.join(root, "src/lib/ai/context-builder.ts"), "utf8");
  assert.match(ctxSrc, /skipSemanticEmbedding:\s*isCasualGreeting/);

  const guardsSrc = fs.readFileSync(path.join(root, "src/lib/auth/guards.ts"), "utf8");
  assert.match(guardsSrc, /export async function resolveLearningConsent/);
  assert.match(guardsSrc, /"consent_scope",\s*scope/);
  assert.match(guardsSrc, /revoked_at/);

  const memLifecycle = fs.readFileSync(path.join(root, "src/lib/ai/memory-lifecycle.ts"), "utf8");
  assert.match(memLifecycle, /resolveLearningConsent/);
  assert.match(memLifecycle, /escapeLikePattern/);
  assert.match(memLifecycle, /isTaskReminder/);

  const expSrc = fs.readFileSync(path.join(root, "src/lib/evolution/experience.ts"), "utf8");
  assert.match(expSrc, /resolveLearningConsent/);

  const regSrc = fs.readFileSync(path.join(root, "src/lib/evolution/registry.ts"), "utf8");
  assert.match(regSrc, /Only active evolution proposals can be rolled back/);
  assert.match(regSrc, /transition_evolution/);

  const memRoute = fs.readFileSync(path.join(root, "src/app/api/memories/route.ts"), "utf8");
  assert.match(memRoute, /searchQuery:\s*query \|\| null/);

  const rateLimit = fs.readFileSync(path.join(root, "src/lib/ai/rate-limit.ts"), "utf8");
  assert.match(rateLimit, /pruneExpiredBuckets/);
});

test("Frontend monochrome light contrast and lazy-loaded workspace architecture stay consistent", () => {
  const layout = fs.readFileSync(path.join(root, "src/app/layout.tsx"), "utf8");
  assert.match(layout, /bg-white text-\[#111\]/);

  const uni = fs.readFileSync(path.join(root, "src/components/cosmos/JabzenUniverse.tsx"), "utf8");
  assert.match(uni, /next\/dynamic/);
  assert.match(uni, /requestIdleCallback/);

  for (const rel of [
    "src/components/cosmos/JabzenUniverse.tsx",
    "src/components/cosmos/LivingCore.tsx",
    "src/components/workspace/JabzenWorkspace.tsx",
    "src/components/workspace/MarkdownMessage.tsx",
    "src/components/workspace/AppShortcuts.tsx",
  ]) {
    const src = fs.readFileSync(path.join(root, rel), "utf8");
    assert.doesNotMatch(
      src,
      /\b(?:text-slate-[123]00|text-indigo-|bg-slate-9|border-slate-[78]00|text-yellow-|bg-indigo-)\b/,
      `${rel} must not contain leftover dark-on-light contrast classes`
    );
  }
});
