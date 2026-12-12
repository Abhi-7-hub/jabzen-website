# JABZEN AI — Development Roadmap (Updated Phase 7)

## Completed & Verified Foundations

- **Phase 1–3 (Completed):** Galaxy homepage, silent Cosmic Core (9 event-driven states), native `<dialog>` workspace, Return-to-Core, reduced-motion, Hostinger static preview (`https://jabzen.com`).
- **Phase 4 (Completed):** Supabase Free Tier PostgreSQL + RLS foundation (`0001`–`0005`), `@supabase/ssr` auth, workspaces, multi-provider AI abstraction (live Gemini Free Tier + local Ollama contract).
- **Phase 5 (Completed & User-Accepted):** PostgreSQL conversation persistence (`0006`), real SSE streaming, Stop/Interrupted recovery, Retry, token-budgeted untrusted context assembly. All 10 manual browser tests confirmed by user.
- **Phase 6 (Completed & User-Accepted):** `pgvector` semantic memory (`0007`), verified `gemini-embedding-001` (`768`-dim), hybrid search, explicit `Remember`/`Forget`, consent-gated `memory_proposals`, sensitive credential guard, Extended AI Memory UI. All 12 Phase 6 manual browser acceptance tests confirmed by user.

## Current Phase

- **Phase 7 (NOT Yet Fully Accepted — Root-Cause & Stabilization Fixes Verified Locally on `dev/phase-7-stabilization`, Pending Prod Redeploy & User Re-Test):**
  - Digital DNA (7 layers), Immutable SHA-256 verified Constitution v1.0.0 (`Abhishek Pratap Singh` creator provenance), 7-tier instruction precedence, and server-verified `<verified_session_identity>` anti-spoofing.
  - Capability Registry & Cognitive Pipeline integration (`classifyInputIntent` incl. `writing_or_drafting` complete email drafts vs `integration_gmail` send/inbox guard), plus Gemini streaming (`maxOutputTokens: 4096`, `thinkingBudget: 512`, `22 s` connect timeout cap, EOF buffer flush) and `next/server` `after()` abort/tracking persistence.
  - Experience & Feedback lifecycle (`/api/experience`), Continuous Evolution Registry Levels `0–2` with strict status transition & snapshot rollback guards (`/api/evolution`), reproducible baseline vs DNA synthetic evaluation (`evaluator.ts`), workspace-scoped consent (`resolveLearningConsent`), and Intelligence & Feedback workspace controls.
  - Primary development continues via **Antigravity** (Codex Cloud postponed) on **Vercel Hobby + Supabase Free (`ap-south-1`, migration `0008` applied) + Gemini Free Tier** at `₹0` additional spend; Hostinger `hostinger_premium_v3` limitations recorded in [HOSTINGER_AUDIT_AND_DEPLOYMENT.md](HOSTINGER_AUDIT_AND_DEPLOYMENT.md).
  - Active blockers, performance baselines, and pending redeploy/rotation/manual gates maintained in [DEVELOPMENT_CONTROL_SYSTEM.md](DEVELOPMENT_CONTROL_SYSTEM.md). Manual desktop/mobile re-verification in [MANUAL_BROWSER_TESTING.md](MANUAL_BROWSER_TESTING.md) awaits redeploy approval and user acceptance before Phase 8.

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
