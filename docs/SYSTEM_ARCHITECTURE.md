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
│  /api/health · /api/auth/session · /auth/callback · /api/ai/chat        │
│  Zod Validation · Sliding-Window Rate Limiter · AbortController Timeout │
└──────────────┬──────────────────────────────────────────┬───────────────┘
               │                                          │
               ▼                                          ▼
┌──────────────────────────────┐        ┌─────────────────────────────────┐
│ SUPABASE POSTGRES + AUTH     │        │ PROVIDER-INDEPENDENT AI ADAPTER │
│ • Auth (Magic Link / OAuth)  │        │ • Gemini API (Free Cloud Tier)  │
│ • RLS Tenant Isolation       │        │ • Ollama (Local M1 Fallback)    │
│ • 13 Memory Scopes + pgvector│        │ • OpenAI-Compatible API         │
│ • Audit Logs & Consent       │        │ • Honest 503 if unconfigured    │
└──────────────────────────────┘        └─────────────────────────────────┘
```

---

## 2. Multi-Tenant & Personal Digital Twin Data Model

Defined in `supabase/migrations/0001_phase4_foundation.sql`:
- **Identity & Workspaces:** `profiles` → `workspaces` (`personal` | `professional`) → `organizations` → `teams` → `workspace_memberships` (`owner`, `admin`, `manager`, `member`, `client_approver`, `viewer`).
- **Auto-Provisioning:** New authenticated users receive an isolated `Personal Intelligence` workspace automatically via `handle_new_user()`.
- **Persistent Intelligence Memory (`memory_records`):** 13 categories (`personal`, `professional`, `preference`, `conversation`, `project`, `task`, `goal`, `routine`, `relationship`, `decision`, `feedback`, `confirmed_fact`, `unconfirmed_info`) with `source`, `owner_id`, `confidence`, `confirmation_status`, `visibility`, `retention_policy`, `consent_id`, `expires_at`, and `embedding vector(768)` for future `pgvector` semantic retrieval.
- **Governance:** `consent_records`, `integration_permissions`, and immutable `audit_logs`.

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
