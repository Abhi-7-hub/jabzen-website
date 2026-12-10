# JABZEN AI — Development Roadmap (Updated Phase 7)

## Completed & Verified Foundations

- **Phase 1–3 (Completed):** Galaxy homepage, silent Cosmic Core (9 event-driven states), native `<dialog>` workspace, Return-to-Core, reduced-motion, Hostinger static preview (`https://jabzen.com`).
- **Phase 4 (Completed):** Supabase Free Tier PostgreSQL + RLS foundation (`0001`–`0005`), `@supabase/ssr` auth, workspaces, multi-provider AI abstraction (live Gemini Free Tier + local Ollama contract).
- **Phase 5 (Completed & User-Accepted):** PostgreSQL conversation persistence (`0006`), real SSE streaming, Stop/Interrupted recovery, Retry, token-budgeted untrusted context assembly. All 10 manual browser tests confirmed by user.
- **Phase 6 (Completed & User-Accepted):** `pgvector` semantic memory (`0007`), verified `gemini-embedding-001` (`768`-dim), hybrid search, explicit `Remember`/`Forget`, consent-gated `memory_proposals`, sensitive credential guard, Extended AI Memory UI. All 12 Phase 6 manual browser acceptance tests confirmed by user.

## Current Phase

- **Phase 7 (Live Backend Verified on Vercel — Pending Manual Browser Acceptance & Credential Rotation):**
  - Digital DNA (7 layers), Immutable SHA-256 verified Constitution v1.0.0, 7-tier instruction precedence.
  - Capability Registry & Cognitive Pipeline integration (`classifyInputIntent`, unavailable external action guard).
  - Experience & Feedback lifecycle (`/api/experience`), Continuous Evolution Registry Levels `0–2` with snapshot rollback (`/api/evolution`), reproducible baseline vs DNA synthetic evaluation (`evaluator.ts`), and Intelligence & Feedback workspace controls.
  - Production hosting finalized on **Vercel Hobby (`https://jabzen.com`, commit `9bfcfec`) + Supabase Free (`ap-south-1`, migration `0008` applied) + Gemini Free Tier** at `₹0` additional spend after Hostinger Premium (`hostinger_premium_v3`) read-only audit confirmed `3/3` website cap (`HTTP 422 [Hosting:9999]`) and shared runtime limits (`docs/HOSTINGER_AUDIT_AND_DEPLOYMENT.md`).
  - Tracking ledger, blockers, technical decisions, performance baselines, and Codex integration rules maintained in [DEVELOPMENT_CONTROL_SYSTEM.md](DEVELOPMENT_CONTROL_SYSTEM.md). Manual desktop/mobile acceptance checklist in [MANUAL_BROWSER_TESTING.md](MANUAL_BROWSER_TESTING.md) awaits user verification before Phase 8.

## Dependency-Aware Future Roadmap (Phases 8–18)

| Phase | Focus | Key Dependencies & Reordering Notes |
| :--- | :--- | :--- |
| **Phase 8** | Human Behaviour & Personality Intelligence | Depends on Phase 7 `experience_events` + `user_preferences` |
| **Phase 9** | Experience-Based Adaptive Learning | Depends on Phase 6 `memory_records` + Phase 8 behavioural signals |
| **Phase 10** | Natural Voice & Emotional Context Intelligence | Real-time voice barge-in & prosody (consent-gated); could run in parallel with Phase 9 if prioritized |
| **Phase 11** | Goal Continuity, Relationships & Life Intelligence | Uses `goals`, `daily_routines`, `relationships`; requires Phase 8–9 boundaries |
| **Phase 12** | Task, Project & Operational Intelligence (IGPL Pilot) | Reuses `projects`, `tasks`, IGPL domain workflows |
| **Phase 13** | Secure Digital Integrations & Platform Safety | Official APIs + OAuth + token encryption + rate limits |
| **Phase 14** | Authorized Execution & Result Verification | Requires Phase 13 OAuth + human approval gates |
| **Phase 15** | Proactive Intelligence & Background Assistance | Requires Phase 11–14 evidence to avoid noisy false alarms; do NOT activate earlier |
| **Phase 16** | Advanced Self-Evaluation & Controlled Evolution (Levels 3–5) | Strictly after security, execution verification, and staging harnesses mature |
| **Phase 17** | Mobile & Desktop Intelligence | Responsive PWA / native companion shells |
| **Phase 18** | Commercial SaaS Readiness & Enterprise Governance | Supabase Pro (leaked password protection), Next.js upgrade evaluation, billing & usage metering |
