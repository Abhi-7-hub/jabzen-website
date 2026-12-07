# JABZEN AI — Development Roadmap (Updated Phase 4)

- **Phase 1 (Completed — Live Static Preview + Local Next.js):** Repository audit, backup branches, galaxy homepage, living cosmic core (9 event-driven states), native `<dialog>` minimal workspace, Return-to-Core, Hostinger static preview (`https://jabzen.com`).
- **Phase 2–3 (Merged into Phase 1 Shell):** Core interaction states (click/double-click/keyboard/touch), reduced-motion compliance, progressive workspace transition, honest unconfigured `/api/ai/chat` endpoint.
- **Phase 4 (Current — Free-First Foundation):**
  - Hardware & dependency audit (`Apple M1 8 GB`, ESLint 9 security cleanup).
  - Supabase Free Tier SQL schema (`0001_phase4_foundation.sql`) with `pgvector`, multi-tenant workspaces, RBAC, 13 memory scopes, consent, audit logs, and strict RLS.
  - `@supabase/ssr` auth helpers + `/api/auth/session` + `/auth/callback`.
  - Provider-independent AI abstraction (`ollama`, `gemini`, `openai`-compatible) with timeouts and rate limiting.
  - Personal Digital Twin modular integration registry (`src/lib/integrations/registry.ts`).
- **Phase 5 (Next):** Configure `.env.local` with Supabase Free Tier + Gemini Free Tier (or local Ollama), run SQL migration, add minimal sign-in inside the workspace modal, and activate real streaming conversation persistence.
- **Phase 6:** Persistent user-controlled memory CRUD + `pgvector` embeddings & semantic retrieval.
- **Phase 7:** Natural voice pipeline (consent-gated speech input + responsive spoken output / barge-in).
- **Phase 8–9:** Verified project/task lifecycle + proactive background monitoring & contextual questioning.
- **Phase 10–12:** Permissioned Autonomy Levels 1–5, Gmail/Calendar/Sheets/Drive/Social integrations, personal testing, and IGPL 11-franchise team testing.
- **Phase 13:** Multi-org commercial SaaS expansion & metered billing.
