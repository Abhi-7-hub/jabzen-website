# JABZEN AI — System Architecture

## 1. High-Level Architectural Paradigm

JABZEN AI uses a **provider-independent, multi-tenant, modular monolith** built on **Next.js (App Router) + TypeScript**, designed to run leanly for a single user initially while cleanly scaling into isolated organizations and background worker pipelines.

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                         CLIENT EXPERIENCE LAYER                         │
│  [Galaxy Canvas / WebGL + Fallback]  <-->  [Living AI Core Controller]  │
│               │ Double-click / Expand (State Preserved)                 │
│               ▼                                                         │
│  [Progressive Workspace Shell: AI Conversation + Contextual Panels]     │
│  (Voice I/O · Tasks · Projects · Content · Approvals · Memory · Tools)  │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ HTTPS / Server Actions / SSE
┌────────────────────────────────────▼────────────────────────────────────┐
│                    API GATEWAY & SECURITY BOUNDARY                      │
│   Auth.js Session · Tenant Isolation · RBAC Policy · Rate Limiter       │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│                   COGNITIVE INTELLIGENCE ENGINE (SERVER)                │
│                                                                         │
│  ┌──────────────────┐   ┌──────────────────┐   ┌─────────────────────┐  │
│  │ AI Orchestrator  │──▶│  Context Engine  │──▶│  Reasoning Engine   │  │
│  └────────┬─────────┘   └──────────────────┘   └──────────┬──────────┘  │
│           │                                               │             │
│  ┌────────▼─────────┐   ┌──────────────────┐   ┌──────────▼──────────┐  │
│  │  Memory Engine   │   │ Behavioural &    │   │ Questioning &       │  │
│  │ (12 Categories)  │   │ Personalization  │   │ Clarification Eng.  │  │
│  └──────────────────┘   └──────────────────┘   └─────────────────────┘  │
│                                                                         │
│  ┌──────────────────┐   ┌──────────────────┐   ┌─────────────────────┐  │
│  │ Planning Engine  │──▶│ Execution Engine │──▶│ Verification Engine │  │
│  └──────────────────┘   │ (Autonomy L1–L5) │   └──────────┬──────────┘  │
│                         └────────┬─────────┘              │             │
│  ┌──────────────────┐            │             ┌──────────▼──────────┐  │
│  │ Proactive Monitor│◀───────────┴─────────────│ Feedback & Learning │  │
│  └──────────────────┘                          └─────────────────────┘  │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│                     DATA, MEMORY & INTEGRATION LAYER                    │
│  PostgreSQL + pgvector (Prisma) · S3/R2 Media · Redis/BullMQ Jobs       │
│  Provider-Agnostic LLM Adapter (OpenAI / Gemini / Anthropic / Local)    │
│  OAuth Integrations (Google Workspace · Social APIs · Webhooks)         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Core Cognitive Modules (13 Engines)

| Engine | Responsibility |
| :--- | :--- |
| **AI Orchestrator** | Routes user voice/text turns through the 8-step cycle (`Observe → Understand → Analyze → Question → Plan → Execute → Verify → Remember`) and emits real core states. |
| **Context Engine** | Assembles scoped workspace state (active project, open tasks, pending approvals, user role, language preference: EN/HI/Hinglish). |
| **Reasoning Engine** | Provider-agnostic LLM adapter executing structured reasoning without locking into one vendor. |
| **Memory Engine** | Stores and retrieves 12 structured memory categories with metadata (`source`, `timestamp`, `ownership`, `confidence`, `permissions`, `retention`, `confirmationStatus`). |
| **Behavioural Personalization Engine** | Adapts tone, brevity, language mix (EN/HI/Hinglish), and routine cadence from confirmed user preferences and feedback. |
| **Proactive Monitoring Engine** | Scheduled jobs scanning authorized project/task graphs for overdue items, missing owners, silent projects, and pending approvals. |
| **Questioning & Clarification Engine** | Evaluates root causes before asking; routes concise questions to the right authorized owner; suppresses duplicate nags. |
| **Decision Support Engine** | Evaluates options, risks, and trade-offs with explicit confidence and missing-data flags. |
| **Planning Engine** | Breaks high-level objectives into verifiable tasks, owners, dependencies, and deadlines. |
| **Task Execution Engine** | Runs permission-gated tool calls across Autonomy Levels 1–5. |
| **Verification Engine** | Confirms external API responses, DB writes, or human sign-offs before reporting completion. |
| **Feedback & Learning Engine** | Captures explicit corrections ("don't do X", "remember Y") to refine memory confidence and preferences. |
| **Permission & Security Engine** | Enforces tenant boundaries, RBAC, autonomy level gates, and prompt-injection guards before any tool runs. |

---

## 3. Data & Memory Architecture

### Multi-Tenant Hierarchy (Commercial Ready)
`Tenant (Organization)` → `Workspace (Personal | Client/Brand e.g. IGPL)` → `Project / Campaign` → `Task / ContentItem / ApprovalStep`

### Structured Memory Categories (12 Scopes)
1. `Personal` · 2. `Professional` · 3. `Conversation` · 4. `Project` · 5. `Organization` · 6. `Team` · 7. `Brand` · 8. `Decision` · 9. `Preference` · 10. `Feedback` · 11. `Behavioural` · 12. `Temporary Working Memory`

Each record enforces:
- `factType`: `CONFIRMED_FACT | AI_INTERPRETATION | HYPOTHESIS`
- `source`, `ownerId`, `tenantId`, `workspaceId`, `confidence` (`0.0–1.0`), `accessLevel`, `retentionPolicy`, `confirmedByUserId`, `expiresAt`.
- Users can **view, edit, confirm, export, and delete** their stored memories at any time.

---

## 4. Reusable Domain Modules (IGPL as First Case Study)

IGPL is modeled as **data and configurable workflow templates**, not hardcoded logic:
- **Brand Profiles & Handles:** e.g., 11 IGPL franchises + `@official.igpl` stored as `WorkspaceBrand` records.
- **Content Pipeline:** `Brief → Script/Caption → Creative Asset → Internal Review → Client Approval → Scheduled/Published → Report`.
- **Reusability:** Any agency, freelancer, or startup can spin up their own workspaces using the exact same domain primitives.

---

## 5. Autonomy & Execution Levels

| Level | Mode | Behavior |
| :--- | :--- | :--- |
| **Level 1** | Observe & Inform | Surfaces risks, overdue items, and summaries passively. |
| **Level 2** | Analyze & Recommend | Proposes plans, captions, or owner assignments. |
| **Level 3** | Prepare for Approval | Stages drafts, emails, calendar invites, or social posts for 1-click sign-off. |
| **Level 4** | Execute Authorized | Runs explicitly approved single-shot actions with post-verification. |
| **Level 5** | Scoped Recurring | Executes narrowly scoped, pre-approved recurring workflows (e.g., daily digest) with full audit logging and instant kill-switch. |

---

## 6. Galaxy Rendering & Progressive Workspace Strategy

- **Primary Visual Engine:** Lightweight HTML5 2D Canvas / WebGL shader particle field (< 2%–5% GPU overhead on modern laptops/phones) with adaptive DPR (`Math.min(window.devicePixelRatio, 2)`), particle count scaling by viewport/hardware concurrency, and pure CSS/SVG fallback when WebGL is unavailable or `prefers-reduced-motion: reduce` is enabled.
- **State Preservation:** The Galaxy Core (`/`) and Progressive Workspace share a single mounted client state tree so transitioning between Core ↔ Workspace never drops conversation history, voice session state, or unsaved drafts.
