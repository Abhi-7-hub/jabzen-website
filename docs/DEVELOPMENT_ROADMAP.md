# JABZEN AI — Phased Development Roadmap (Phases 1–13)

Each phase ships independently with clear acceptance criteria and verified boundaries. No phase claims unimplemented functionality.

---

### Phase 1: Repository Audit, Product Architecture, Brand Identity & Minimal Galaxy Homepage
- **Scope:** Resolve repo conflicts safely (preserve portfolio/IGPL archive), finalize architecture docs, design original cosmic AI core identity, and build the visually silent full-screen galaxy homepage (`/`).
- **Acceptance Criteria:** Default screen shows only deep-space galaxy background + centered cosmic core; zero navbars/cards/chat inputs/welcome clutter; smooth 60fps on desktop/mobile; `prefers-reduced-motion` fallback.

### Phase 2: Central Intelligence Core Animations & Interaction States
- **Scope:** Wire all 9 event-driven visual core states (`Idle`, `Listening`, `Thinking`, `Speaking`, `Executing`, `Completed`, `Attention Required`, `Error`, `Offline`) to real application state hooks (no fake processing animations).
- **Acceptance Criteria:** Every state visually distinct and triggered strictly by genuine system/user events; keyboard + touch accessible.

### Phase 3: Workspace Transition & Minimal Application Interface
- **Scope:** Single-click voice permission flow, double-click cinematic expansion from core into minimal progressive-disclosure workspace, primary AI conversation view, on-demand contextual panels, and Return-to-Core preservation.
- **Acceptance Criteria:** Double-click expands seamlessly from core; closing returns smoothly to galaxy without losing conversation state.

### Phase 4: Secure Authentication & Database Foundation
- **Scope:** PostgreSQL + Prisma (+ `pgvector`), Auth.js v5 authentication, multi-tenant schema (`Tenant`, `Workspace`, `Membership`, `AuditLog`), and RBAC enforcement.
- **Acceptance Criteria:** Private data unreachable without valid session; strict tenant isolation tests pass.

### Phase 5: AI Conversation & Contextual Reasoning
- **Scope:** Provider-agnostic server-side `/api/ai/chat` streaming endpoint, English/Hindi/Hinglish system prompt grounding, and context injection from active workspace.
- **Acceptance Criteria:** Server keys never exposed to client; real streaming responses with truthful uncertainty handling.

### Phase 6: Persistent, User-Controlled Memory
- **Scope:** 12 structured memory categories with metadata (`source`, `timestamp`, `confidence`, `confirmationStatus`, `retention`), semantic `pgvector` retrieval, and user UI to inspect/correct/export/delete memories.
- **Acceptance Criteria:** Confirmed facts distinguished from AI interpretations; full CRUD + JSON export working.

### Phase 7: Natural Voice Interaction
- **Scope:** Consent-gated speech-to-text, barge-in interruption during AI speech, responsive pacing, and real `Listening`/`Speaking` core modulation.
- **Acceptance Criteria:** Mic never activates without consent; user can interrupt spoken output naturally.

### Phase 8: Project & Task Management
- **Scope:** Full project/task lifecycle tracking (owner, creator, assignee, status, blockers, dependencies, verified completion evidence, activity history).
- **Acceptance Criteria:** Zero fabricated progress; tasks require verified evidence or explicit user confirmation.

### Phase 9: Proactive Intelligence & Contextual Questioning
- **Scope:** Background monitoring jobs detecting inactive projects, overdue tasks, missing owners, and pending approvals; root-cause investigation before asking concise, non-repetitive questions.
- **Acceptance Criteria:** Confirmed explanations suppressed from repeat alerts unless context changes; configurable notification frequency.

### Phase 10: Permission-Controlled Execution & Integrations
- **Scope:** Autonomy Levels 1–5, OAuth integrations (Gmail, Google Calendar, Drive, Sheets, social APIs), execution verification, error recovery, and cancellation.
- **Acceptance Criteria:** External/sensitive actions gated by human approval; all tool runs logged in `AuditLog`.

### Phase 11: Personal Real-World Testing
- **Scope:** Daily personal use by founder (voice briefings, personal tasks, memory accuracy, latency & mobile tuning).
- **Acceptance Criteria:** Sustained daily reliability, clean EN/HI/Hinglish conversations, and zero privacy leaks.

### Phase 12: Professional Team Testing Using IGPL Workflows
- **Scope:** Reusable marketing workspace modules seeded with IGPL (11 franchises, calendars, creative review, approvals, daily/weekly reports) tested by team members under RBAC.
- **Acceptance Criteria:** Multi-user role isolation verified; IGPL workflows run without hardcoding IGPL into core AI engine.

### Phase 13: Commercial SaaS Expansion
- **Scope:** Self-serve organization onboarding, custom roles, subscription plans, API usage metering, billing webhooks, and enterprise audit exports.
- **Acceptance Criteria:** Isolated multi-org production deployment with usage quotas and billing enforcement.
