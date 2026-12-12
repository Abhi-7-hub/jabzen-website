# JABZEN AI — System Architecture (Updated Phase 4)

## 1. Free-First Unified Infrastructure

To maximize security and keep development cost at **₹0**, JABZEN AI consolidates **Managed PostgreSQL**, **`pgvector` semantic storage**, **Authentication**, and **Database-Level Row-Level Security (RLS)** into a single **Supabase Free Tier** stack (`@supabase/supabase-js` + `@supabase/ssr`) rather than running separate Auth.js + Prisma + Redis infrastructure during early phases.

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                         CLIENT EXPERIENCE LAYER                         │
│  [Galaxy Canvas] <──> [Living AI Core (9 States)]                       │
│         │ Double-Click / Shift+Enter (Native <dialog> Modal)            │
│         ▼                                                               │
│  [Minimal Progressive Workspace: Conversation + Contextual Modules]       │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ HTTPS + HTTP-only Session Cookies
┌────────────────────────────────────▼────────────────────────────────────┐
│                NEXT.JS APP ROUTER & SECURITY BOUNDARY                   │
│  src/middleware.ts · /api/health · /api/auth/session · /auth/callback   │
│  /api/workspaces · /api/conversations · /api/ai/chat/stream (SSE)       │
│  /api/memories · /api/preferences · /api/consents · /api/audit          │
│  context-builder.ts (Budgeting + Untrusted Fencing) · Rate Limiter      │
└──────────────┬──────────────────────────────────────────┬───────────────┘
               │                                          │
               ▼                                          ▼
┌──────────────────────────────┐        ┌─────────────────────────────────┐
│ SUPABASE POSTGRES + AUTH     │        │ PROVIDER-INDEPENDENT AI ADAPTER │
│ • Auth (Magic Link / Pass)   │        │ • Gemini API (Free Cloud Tier)  │
│ • private.* RLS + Grants     │        │ • Ollama (Local M1 Fallback)    │
│ • 13 Memory Scopes + vectors │        │ • OpenAI-Compatible API         │
│ • Audit Logs & Consent       │        │ • Honest 503 if unconfigured    │
└──────────────────────────────┘        └─────────────────────────────────┘
```

---

## 2. Multi-Tenant & Personal Digital Twin Data Model

Defined across migrations `0001_phase4_foundation.sql` through `0004_phase4_table_grants.sql`:
- **Identity & Workspaces:** `profiles` → `workspaces` (`personal` | `professional`) → `organizations` → `teams` → `workspace_memberships` (`owner`, `admin`, `manager`, `member`, `client_approver`, `viewer`).
- **Auto-Provisioning & Creation:** New authenticated users receive an isolated `Personal Intelligence` workspace automatically via `private.handle_new_user()`. Additional workspaces use `public.create_workspace_for_user(...)` (`SECURITY INVOKER`).
- **Persistent Intelligence Memory (`memory_records`):** 13 categories (`personal`, `professional`, `preference`, `conversation`, `project`, `task`, `goal`, `routine`, `relationship`, `decision`, `feedback`, `confirmed_fact`, `unconfirmed_info`) with `source`, `owner_id`, `confidence`, `confirmation_status`, `visibility`, `retention_policy`, `consent_id`, `expires_at`, and `embedding extensions.vector(768)` (`match_memory_records`).
- **Governance:** `consent_records`, `integration_permissions`, and append-only `audit_logs`.

---

## 3. Personal Digital Twin Modular Integration Architecture

Defined cleanly in `src/lib/integrations/registry.ts` (all integrations remain modular, consent-gated, and inactive until their target phases):

| Domain | Modules | Autonomy Gate |
| :--- | :--- | :--- |
| **Communication** | Gmail, WhatsApp, Mobile & Phone Services | Level 3–4 (explicit approval for external send) |
| **Productivity** | Google Calendar, Google Sheets, Google Drive | Level 3 (draft/stage before write) |
| **Social Media** | Instagram, Facebook, LinkedIn | Level 4 (Phase 12 marketing workflows) |
| **Operations** | Client & Portfolio Management (IGPL + future clients), Research & Synthesis, Daily Tasks, Proactive Monitoring, Authorized Execution | Level 2–5 |
| **Life Context** | Personal Life, Family & Friends Context (`relationships`, `daily_routines`, `goals`) | Strictly isolated inside `personal` workspace + consent |

---

## 4. Provider-Independent AI Layer (`src/lib/ai/`)

- `types.ts`: Unified completion, token usage, timeout, and error contracts.
- `providers/gemini.ts`: Server-only Gemini REST adapter (recommended primary free cloud tier for Apple M1 8 GB).
- `providers/ollama.ts`: Local Ollama adapter (`OLLAMA_BASE_URL` + `OLLAMA_MODEL`) for offline/private use.
- `providers/openai.ts`: OpenAI-compatible REST adapter (`OPENAI_BASE_URL` customizable).
- `orchestrator.ts`: Selects provider (`AI_PROVIDER=auto|ollama|gemini|openai|none`), enforces `AI_RATE_LIMIT_PER_MINUTE` + `AI_TIMEOUT_MS`, and returns an honest `503 configuration_required` when unconfigured (never fake AI replies).

---

## 5. Phase 6 Semantic Memory, Embeddings & Consent Lifecycle (`src/lib/ai/`)

- **Embedding Engine (`src/lib/ai/embeddings/`):**
  - `gemini.ts`: Uses verified free-tier `gemini-embedding-001` (`outputDimensionality: 768`, `RETRIEVAL_DOCUMENT` / `RETRIEVAL_QUERY`, L2-normalized to unit length before pgvector storage/querying).
  - `ollama.ts`: Privacy-first local adapter (`/api/embed`) requiring exact `768`-dimension match to prevent mixing incompatible vector spaces.
  - `index.ts`: Configurable via `EMBEDDING_PROVIDER=auto|gemini|ollama|none`, SHA-256 `content_hash` deduplication/no-op edit skip, shared `rate-limit.ts`, and honest `indexed` / `failed` / `lexical_only` status reporting.
  - `credential-guard.ts`: Blocks private keys, API keys (`sk-`, `AIza`, `sb_secret_`), JWTs, passwords, PINs, and OTPs from entering `memory_records` or `memory_proposals`.
- **Hybrid Retrieval (`src/lib/ai/memory-retrieval.ts`):**
  - Invokes caller-RLS `SECURITY INVOKER` RPC `public.search_memories_hybrid` combining pgvector cosine similarity (`HNSW`), PostgreSQL `'simple'` full-text `ts_rank_cd`, `importance` (1–5), recency decay, and `confirmation_status = 'confirmed'` priority.
  - Enforces minimum relevance thresholds, deduplicates >=85% overlapping entries, annotates conflicting preferences cleanly, updates `last_retrieved_at`, and falls back gracefully to lexical search before `0007` or when embeddings are unavailable.
- **Controlled Lifecycle (`src/lib/ai/memory-lifecycle.ts` & `/api/memories/*`):**
  - Supports `/api/memories` (CRUD + re-embed on text change), `/api/memories/search` (hybrid search), `/api/memories/proposals` (approve/reject pending proposals), and `/api/memories/reindex` (bounded batch <= 10).
  - Handles explicit conversational `Remember`/`Forget` commands with DB-verified `<memory_action_result>` facts and queues lightweight pattern observations into `memory_proposals` (never auto-writing unapproved permanent memories).

---

## 6. Phase 7 Digital DNA, Constitution & Continuous Evolution (`src/lib/dna/`, `src/lib/capabilities/`, `src/lib/evolution/`)

- **Digital DNA Constitution (`src/lib/dna/`):** Zod-validated, frozen 7-layer architecture (`Core`, `Cognitive`, `Behavioural`, `Personal`, `Adaptive`, `Evolution`, `Safety`) verified at runtime via SHA-256 digest (`verifyConstitutionIntegrity`) with strict 7-rank instruction precedence.
- **Capability Registry & Cognitive Pipeline (`src/lib/capabilities/registry.ts`, `src/lib/ai/cognitive-pipeline.ts`):** Evaluates real availability across AI providers, embeddings, DB health, and planned OAuth integrations; injects honest limitation guards whenever unavailable external actions (e.g., Gmail/Instagram sends) are requested.
- **Experience & Evolution Registry (`src/lib/evolution/`):** Structured `experience_events` with deduplication & credential blocking, workspace-scoped learning consent (`resolveLearningConsent`), feedback -> reviewable low-risk `evolution_proposals` (`Levels 0-2`), state-validated `approve_apply` and `rollback` (with default restoration if snapshot is empty), non-blocking `after()` stream abort/audit persistence in `/api/ai/chat/stream`, and `runPhase7DeterministicEvaluation()` comparing Baseline vs Digital DNA at `₹0` extra LLM cost.

---

## 7. Production Hosting, Hostinger Audit & Staging Strategy

- **Current Live Production (`₹0` extra cost):** Deployed on **Vercel Hobby** (`https://jabzen.com` / `https://www.jabzen.com`) paired with **Supabase Free Tier** (PostgreSQL + `pgvector` + Auth + RLS) and **Google Gemini Free Tier**.
- **Hostinger Read-Only Audit (`hostinger_premium_v3`):** Completed 2026-12-10 and documented in [HOSTINGER_AUDIT_AND_DEPLOYMENT.md](file:///Users/abhishekpratapsingh/Documents/Codex/2026-06-09/hii/outputs/jabzen/docs/HOSTINGER_AUDIT_AND_DEPLOYMENT.md). Key findings: `1 CPU / 1 GB RAM / 80 NPROC` shared across `3/3` active websites, `120 s` Node.js HTTP timeout, no inbound WebSockets, no background daemons, MySQL-only DBs, and official Hostinger documentation gating managed Node.js Web Apps to Business/Cloud plans — making Vercel Hobby + Supabase Free the preferred zero-cost primary runtime while supporting an isolated `*.hostingersite.com` staging plan if approved.
