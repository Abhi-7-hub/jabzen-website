# JABZEN AI — Development Roadmap (Updated Phase 4)

- **Phase 1 (Completed — Live Static Preview + Local Next.js):** Repository audit, backup branches, galaxy homepage, living cosmic core (9 event-driven states), native `<dialog>` minimal workspace, Return-to-Core, Hostinger static preview (`https://jabzen.com`).
- **Phase 2–3 (Merged into Phase 1 Shell):** Core interaction states (click/double-click/keyboard/touch), reduced-motion compliance, progressive workspace transition, honest unconfigured `/api/ai/chat` endpoint.
- **Phase 4 (Current Checkpoint — Free-First Secure Foundation):**
  - Hardware & dependency audit (`Apple M1 8 GB`, ESLint 9 security cleanup).
  - Supabase Free Tier SQL migrations applied (`0001_phase4_foundation.sql`, `0002_phase4_rls_hardening.sql`, `0003_phase4_advisor_hardening.sql`): `extensions.vector` (`pgvector`), multi-tenant workspaces, RBAC, 13 memory scopes, consent, append-only audit logs, 34 FK indexes, `private.*` RLS helpers, `0` Advisor security/performance warnings.
  - Least-privilege table grant migration prepared (`0004_phase4_table_grants.sql`) pending user approval.
  - `@supabase/ssr` middleware, `/api/auth/session`, `/api/auth/signout`, `/auth/callback` (open-redirect hardened), authenticated `/api/workspaces`, `/api/memories`, `/api/preferences`, `/api/consents`, `/api/audit`, and Workspace Account/Memory/Audit UI.
  - Provider-independent AI abstraction (`ollama`, `gemini`, `openai`-compatible) with timeouts, rate limiting, and fail-closed `503` (Gemini quota pending).
  - Personal Digital Twin modular integration registry (`src/lib/integrations/registry.ts`).
  - Automated security test suite (`tests/security-phase4.mjs`) and live multi-tenant RLS harness (`scripts/verify-supabase-rls.mjs`).
- **Phase 5 (Next):** Configure `.env.local` with Supabase Free Tier + Gemini Free Tier (or local Ollama), run SQL migration, add minimal sign-in inside the workspace modal, and activate real streaming conversation persistence.
- **Phase 6:** Persistent user-controlled memory CRUD + `pgvector` embeddings & semantic retrieval.
- **Phase 7:** Natural voice pipeline (consent-gated speech input + responsive spoken output / barge-in).
- **Phase 8–9:** Verified project/task lifecycle + proactive background monitoring & contextual questioning.
- **Phase 10–12:** Permissioned Autonomy Levels 1–5, Gmail/Calendar/Sheets/Drive/Social integrations, personal testing, and IGPL 11-franchise team testing.
- **Phase 13:** Multi-org commercial SaaS expansion & metered billing.
