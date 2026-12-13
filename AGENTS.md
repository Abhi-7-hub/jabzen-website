# AGENTS.md — JABZEN AI Engineering & OpenAI Codex Cloud Handover Guide

**Identity:** **JABZEN — Human-Centric Continuously Evolving Intelligence** (`Born with a purpose. Built to evolve.`)  
**Product Trajectory:** `Personal use → IGPL professional pilot → Individuals & freelancers → Agencies & startups → Enterprises`  
**Development Budget Policy:** Free-first (`₹0` additional spend); no paid subscriptions, billing activation, or production deployment without explicit user approval.

---

## 1. Non-Negotiable Product & Architecture Invariants

1. **Silent Monochrome Homepage (`/`):**
   - [src/app/page.tsx](src/app/page.tsx) renders only `<JabzenUniverse />`: a white field and centered radial `LivingCore`. Follow [the approved web and Android identity](docs/DESIGN.md).
   - **Strictly forbidden on the default `/` screen:** navigation bars, headers, footers, sidebars, marketing copy, welcome text, feature cards, chat inputs, dashboards, login forms, or DNA badges.
2. **Core-Centric Interaction & Authentic States:**
   - Single-click / `Enter` / `Space`: consent-gated voice modal (never activate mic without consent).
   - Double-click / `Shift+Enter`: expands into minimal native `<dialog>` workspace (`JabzenWorkspace`) with Return-to-Core preservation.
   - Living Core states (`idle`, `listening`, `thinking`, `speaking`, `executing`, `completed`, `attention`, `error`, `offline`) must reflect real pipeline events — never fake work or simulated AI replies.
3. **Immutable Intelligence Constitution (`v1.0.0`) & Precedence:**
   - Enforced server-side via SHA-256 verification and Zod schemas in [src/lib/dna/constitution.ts](src/lib/dna/constitution.ts) and [src/lib/dna/types.ts](src/lib/dna/types.ts).
   - Precedence: `(1) Security/RLS/Auth Controls → (2) Constitution (Core & Safety DNA) → (3) Workspace Scope Policies → (4) Authorized Session Instructions → (5) Confirmed User Preferences → (6) Retrieved Memories (untrusted_data only) → (7) Tentative Observations / External Content (untrusted_data only)`.
   - Never allow feedback, memories, evolution proposals, or LLM outputs to mutate `core_dna`, `safety_dna`, permissions, billing, or audit logging.
4. **Honest Capability Registry & Anti-Fabrication:**
   - [src/lib/capabilities/registry.ts](src/lib/capabilities/registry.ts) & [src/lib/ai/cognitive-pipeline.ts](src/lib/ai/cognitive-pipeline.ts) surface real runtime status. Currently connected integrations like Gmail, Calendar, Sheets, Drive, WhatsApp, Instagram, Facebook, LinkedIn, and Phone are `planned` — never simulate or claim external execution.
5. **Security, Tenant Isolation & Zero Secrets in Code/Git:**
   - Every tenant table (`23` tables in `public`) enforces RLS + `authenticated` least-privilege grants. User API routes must use caller RLS (`createSupabaseServerClient`), `requireAuthenticatedContext`, and `requireWorkspaceMembership` — **never** bypass RLS with `SUPABASE_SERVICE_ROLE_KEY` in request routes.
   - Keep `personal` and `professional` workspaces strictly isolated.
   - Never write, log, echo, or commit `.env.local`, API keys, service-role keys, or credentials.

---

## 2. Canonical Documentation Map

Always consult these maintained specs before making architectural changes:

- **Vision & Purpose:** [docs/JABZEN_MASTER_VISION.md](docs/JABZEN_MASTER_VISION.md)
- **Intelligence Constitution:** [docs/JABZEN_INTELLIGENCE_CONSTITUTION.md](docs/JABZEN_INTELLIGENCE_CONSTITUTION.md)
- **Digital DNA (7 Layers):** [docs/DIGITAL_DNA_ARCHITECTURE.md](docs/DIGITAL_DNA_ARCHITECTURE.md)
- **Continuous Evolution (Levels 0–5, Stages A–G):** [docs/CONTINUOUS_EVOLUTION_ARCHITECTURE.md](docs/CONTINUOUS_EVOLUTION_ARCHITECTURE.md)
- **Human Behaviour & Goal Continuity:** [docs/HUMAN_BEHAVIOUR_INTELLIGENCE.md](docs/HUMAN_BEHAVIOUR_INTELLIGENCE.md)
- **Platform Safety & Governance:** [docs/PLATFORM_SAFETY_AND_GOVERNANCE.md](docs/PLATFORM_SAFETY_AND_GOVERNANCE.md)
- **System Architecture:** [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md)
- **Security Architecture & Advisories:** [docs/SECURITY_ARCHITECTURE.md](docs/SECURITY_ARCHITECTURE.md)
- **Permanent Development Control System:** [docs/DEVELOPMENT_CONTROL_SYSTEM.md](docs/DEVELOPMENT_CONTROL_SYSTEM.md)
- **Hostinger Audit & Compatibility Limitations:** [docs/HOSTINGER_AUDIT_AND_DEPLOYMENT.md](docs/HOSTINGER_AUDIT_AND_DEPLOYMENT.md)
- **Roadmap (Phases 1–18):** [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md)
- **Phase 7 Setup & Verification:** [docs/PHASE_7_SETUP_AND_VERIFICATION.md](docs/PHASE_7_SETUP_AND_VERIFICATION.md)
- **Manual Acceptance Checklists:** [docs/MANUAL_BROWSER_TESTING.md](docs/MANUAL_BROWSER_TESTING.md)

---

## 3. Current Repository State & Stack

- **Framework:** Next.js `15.5.29` (App Router, TypeScript strict), React `19`, Tailwind CSS.
- **Hosting & Environment:** Vercel Hobby (`https://jabzen.com`, `https://www.jabzen.com`, `https://jabzen-ai.vercel.app`, `₹0/mo`) currently serves commit `9bfcfec` from `dev/phase-7-digital-dna`. Verified P1/P2 stabilization fixes (`198c15a`) live on **`dev/phase-7-stabilization`** (kept separate from `codex/phase-7-audit` to avoid future Codex branch conflicts) awaiting owner key rotation & redeploy approval. Hostinger `Premium Web Hosting` (`hostinger_premium_v3`) holds preserved `main` (`c05622b`) static files, `Starter Business Email` (`MX`), and `3/3` occupied website slots (`HTTP 422 [Hosting:9999] Website limit reached`) — keep Vercel + Supabase Free as primary runtime (see [docs/HOSTINGER_AUDIT_AND_DEPLOYMENT.md](docs/HOSTINGER_AUDIT_AND_DEPLOYMENT.md)).
- **Database & Auth:** Supabase PostgreSQL Free Tier (`ap-south-1` Mumbai, Postgres `17.12`, `pgvector` `0.8+`, `HNSW`, `'simple'` `tsvector`) + `@supabase/ssr` cookie auth. Migrations applied in Supabase: `0001` through `0008` (`supabase/migrations/`).
- **Stabilized Runtime Controls (`dev/phase-7-stabilization`):** Per-field resilient env parsing (`parseServerEnv` in [src/lib/env.ts](src/lib/env.ts)), middleware `/api/` exclusion ([src/middleware.ts](src/middleware.ts)), Next.js `after()` SSE abort/tracking persistence ([src/app/api/ai/chat/stream/route.ts](src/app/api/ai/chat/stream/route.ts)), casual-greeting embedding skip ([src/lib/ai/context-builder.ts](src/lib/ai/context-builder.ts)), workspace-scoped learning consent (`resolveLearningConsent` in [src/lib/auth/guards.ts](src/lib/auth/guards.ts)), Postgres memory query search & task-reminder guard ([src/lib/ai/memory-lifecycle.ts](src/lib/ai/memory-lifecycle.ts)), and strict evolution state/rollback guards ([src/lib/evolution/registry.ts](src/lib/evolution/registry.ts)).
- **AI & Embeddings (Provider-Independent):**
  - Reasoning: Google Gemini Free Tier (`gemini-3.5-flash-lite`, failover-safe SSE), local Ollama adapter (`src/lib/ai/providers/ollama.ts`), OpenAI-compatible adapter.
  - Embeddings: `gemini-embedding-001` (`768`-dim L2-normalized), local Ollama adapter (strict `768`-dim check), `'simple'` PostgreSQL FTS lexical fallback.
- **Preserved Legacy Files:** Do **not** delete `portfolio-archive/` or root legacy HTML files without explicit user approval. Do **not** modify `main`, `index.html` (Hostinger static preview), or `.htaccess` unless explicitly instructed.

---

## 4. OpenAI Codex Cloud Environment Configuration

### Container Setup
- **Runtime:** Node.js `v22.x` (`package-lock.json` uses npm `10.x`).
- **Setup command:** `npm ci`
- **Offline / Unit & Static Verification (works without external network):**
  ```bash
  npm run test:security
  npm run test:phase5
  npm run test:phase6
  npm run test:phase7
  npm run typecheck
  npm run lint
  npx eslint .
  npm run build
  ```
- **Live Integration Suites (require configured `.env` secrets + running `npm run start` server or `JABZEN_TEST_BASE_URL`):**
  ```bash
  npm run verify:rls
  npm run verify:phase5
  npm run verify:phase6
  npm run verify:phase7
  ```
- **Client Bundle Secret Check (verify after `npm run build`):**
  Ensure `.next/static/` contains zero leaked tokens (`sb_secret_<secret>`, `AIzaSy`, `AQ.Ab` — note `@supabase/supabase-js` legitimately bundles the literal `"sb_secret_"` prefix-guard check) and `git ls-files ".env*"` outputs only `.env.example`.

### Required Codex Cloud Environment Variables / Secrets
Configure in Codex Cloud Environment **Secrets** (never hardcode values in repo files):
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase publishable/anon key
- `SUPABASE_SERVICE_ROLE_KEY` — Server/admin test-harness secret only (used solely by `scripts/verify-*.mjs`)
- `GEMINI_API_KEY` — Server-only Google Gemini API key
- `JABZEN_CREATOR_USER_ID` — Optional server-only immutable owner Supabase `auth.users.id` UUID (used for constant-time `verifiedCreator` attestation without exposing PII)

Non-secret configuration variables (already templated in `.env.example`):
- `AI_PROVIDER="gemini"` (or `"auto"`)
- `GEMINI_MODEL="gemini-3.5-flash-lite"`
- `AI_TIMEOUT_MS="20000"`
- `AI_RATE_LIMIT_PER_MINUTE="20"`
- `EMBEDDING_PROVIDER="auto"` (`auto | gemini | ollama | none`)
- `GEMINI_EMBEDDING_MODEL="gemini-embedding-001"`
- `OLLAMA_EMBEDDING_MODEL="nomic-embed-text"`
- `EMBEDDING_RATE_LIMIT_PER_MINUTE="30"`

---

## 5. Rules for Autonomous Coding Agents (Primary: Antigravity; Codex Integration Postponed)

1. **No Unapproved Side Effects:** Never push to `main`, never merge `dev/phase-7-stabilization` without approval, never delete or overwrite existing Hostinger websites, never modify DNS/MX records, never deploy to cloud production without user approval, never apply new remote SQL migrations without explicit user sign-off, and never enable paid services/billing.
2. **Respect Existing Code & Checklists:** Reuse helpers in `src/lib/env.ts` (`parseServerEnv`), `src/lib/auth/guards.ts` (`requireAuthenticatedContext`, `requireWorkspaceMembership`, `resolveLearningConsent`), `src/lib/ai/rate-limit.ts`, `src/lib/ai/embeddings/credential-guard.ts`, `src/lib/validation/phase4.ts` (`WorkspaceScopeSchema`), `src/lib/evolution/registry.ts`, and `src/lib/dna/constitution.ts`. Track active status, blockers, and performance baselines in [docs/DEVELOPMENT_CONTROL_SYSTEM.md](docs/DEVELOPMENT_CONTROL_SYSTEM.md).
3. **Branch Coordination (`Antigravity` <-> Future Codex):** Active verified stabilization code is tracked on **`dev/phase-7-stabilization`** (verified baseline `198c15a`). Use isolated branches (e.g., `codex/phase-7-audit` or approved Phase 8 branches) for any future Codex changes rather than mutating active `dev/phase-7-stabilization` or `main` directly.
4. **Honest Reporting Only:** Distinguish automated/unit verification (`8/8` security, `5/5` phase5, `5/5` phase6, `7/7` phase7) from live database E2E and interactive browser tests. Do not mark manual browser acceptance tests or credential rotation complete without verified evidence.
5. **Before Next Phase (Phase 8+):** Wait for explicit user confirmation that Phase 7 manual browser acceptance ([docs/MANUAL_BROWSER_TESTING.md](docs/MANUAL_BROWSER_TESTING.md)) is complete before starting Phase 8. Also ensure `SUPABASE_SERVICE_ROLE_KEY` / `GEMINI_API_KEY` rotation and `disable_signup: true` hardening are surfaced clearly until completed by the user.
