# AGENTS.md — JABZEN AI Engineering & OpenAI Codex Cloud Handover Guide

**Identity:** **JABZEN — Human-Centric Continuously Evolving Intelligence** (`Born with a purpose. Built to evolve.`)  
**Product Trajectory:** `Personal use → IGPL professional pilot → Individuals & freelancers → Agencies & startups → Enterprises`  
**Development Budget Policy:** Free-first (`₹0` additional spend); no paid subscriptions, billing activation, or production deployment without explicit user approval.

---

## 1. Non-Negotiable Product & Architecture Invariants

1. **Silent Cosmic Homepage (`/`):**
   - [src/app/page.tsx](src/app/page.tsx) renders only `<JabzenUniverse />`: an infinite dark/midnight-blue cosmic canvas (`GalaxyCanvas`) + centered `LivingCore`.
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
- **Hosting & Environment:** Vercel Hobby (`https://jabzen.com`, `https://www.jabzen.com`, `https://jabzen-ai.vercel.app`, `₹0/mo`) deployed from `dev/phase-7-digital-dna`. Hostinger `Premium Web Hosting` (`hostinger_premium_v3`) holds preserved `main` static files, `Starter Business Email` (`MX`), and `3/3` occupied website slots (`HTTP 422 [Hosting:9999] Website limit reached`) — keep Vercel + Supabase Free as primary runtime (see [docs/HOSTINGER_AUDIT_AND_DEPLOYMENT.md](docs/HOSTINGER_AUDIT_AND_DEPLOYMENT.md)).
- **Database & Auth:** Supabase PostgreSQL Free Tier (`ap-south-1` Mumbai, Postgres `17.12`, `pgvector` `0.8+`, `HNSW`, `'simple'` `tsvector`) + `@supabase/ssr` cookie auth. Migrations applied in Supabase: `0001` through `0008` (`supabase/migrations/`).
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
  Ensure `.next/static/` contains zero `sb_secret_`, `AIzaSy`, or `AQ.` tokens and `git ls-files ".env*"` outputs only `.env.example`.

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

1. **No Unapproved Side Effects:** Never push to `main`, never delete or overwrite existing Hostinger websites, never modify DNS/MX records, never deploy to cloud production without user approval, never apply new remote SQL migrations without explicit user sign-off, and never enable paid services/billing.
2. **Respect Existing Code & Checklists:** Reuse helpers in `src/lib/auth/guards.ts`, `src/lib/ai/rate-limit.ts`, `src/lib/ai/embeddings/credential-guard.ts`, `src/lib/validation/phase4.ts` (`WorkspaceScopeSchema`), and `src/lib/dna/constitution.ts`. Track active status, blockers, and performance baselines in [docs/DEVELOPMENT_CONTROL_SYSTEM.md](docs/DEVELOPMENT_CONTROL_SYSTEM.md).
3. **Honest Reporting Only:** Distinguish automated/unit verification from live database E2E and interactive browser tests. Do not mark manual browser acceptance tests or credential rotation complete without verified evidence.
4. **Before Next Phase (Phase 8+):** Wait for explicit user confirmation that Phase 7 manual browser acceptance ([docs/MANUAL_BROWSER_TESTING.md](docs/MANUAL_BROWSER_TESTING.md)) is complete before starting Phase 8. Also ensure `SUPABASE_SERVICE_ROLE_KEY` / `GEMINI_API_KEY` rotation and `disable_signup: true` hardening are surfaced clearly until completed by the user.
