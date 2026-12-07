# JABZEN AI — Security & Privacy Architecture

## 1. Security Foundation

Security, privacy, and tenant isolation are built into the foundation from Phase 1 onward—not bolted on later.

---

## 2. Core Controls

| Domain | Architecture & Enforcement |
| :--- | :--- |
| **Authentication** | Auth.js (NextAuth v5) with HTTP-only `Secure`, `SameSite=Lax` encrypted session cookies, Passkeys/Magic Link/OAuth, and short-lived session rotation. Minimal homepage never bypasses auth gates for private workspaces. |
| **Multi-Tenant Isolation** | Every database table carrying user/org data (`Workspace`, `Project`, `Task`, `AiMemory`, `Approval`, `AuditLog`) includes `tenantId`. All Prisma queries execute through a tenant-scoped repository helper—zero unscoped raw reads. |
| **RBAC & Least Privilege** | Roles (`OWNER`, `ADMIN`, `MANAGER`, `MEMBER`, `CLIENT_APPROVER`) checked server-side on every API route and server action. Personal workspaces are strictly isolated from Organization/Team workspaces. |
| **API & Credential Hygiene** | LLM keys (`OPENAI_API_KEY`, `GEMINI_API_KEY`), DB URLs, and OAuth client secrets remain strictly server-side (`process.env`). Never prefixed with `NEXT_PUBLIC_`. Integration OAuth tokens encrypted at rest (AES-256-GCM envelope encryption). |
| **Voice & Sensor Privacy** | Microphone access requires explicit user gesture (Single Click) + browser permission prompt. No continuous background recording, no hidden audio capture, and clear visual `Listening` state whenever mic is active. |
| **Consent-Based Memory** | Users can inspect, edit, confirm, export (JSON), and hard-delete any memory record. Sensitive/PII categories require explicit confirmation before long-term retention. |
| **Prompt Injection Defense** | Strict separation between system instructions, verified tool schemas (Zod-validated), and untrusted external content (emails, client comments, web pages). External text is wrapped as data and never granted autonomous Level 4–5 tool execution without human approval. |
| **Human-in-the-Loop Gates** | External communications (emails, social publishing), financial actions, destructive deletions, and permission changes require explicit user confirmation regardless of autonomy settings. |
| **Rate Limiting & Abuse Control** | Per-IP and per-tenant token/request sliding-window rate limiting on `/api/ai/*`, voice endpoints, and auth routes. |
| **Auditability & Recovery** | Immutable `AuditLog` entries for every AI tool call, approval decision, integration token grant/revocation, and memory mutation, paired with automated daily PostgreSQL backups. |
| **Transport & Storage Encryption** | TLS 1.3 in transit; AES-256 encryption at rest for PostgreSQL, object storage (S3/R2), and backup snapshots. |

---

## 3. Minimal Homepage Security Boundary

Because the default homepage is visually silent:
- **Unauthenticated visitor:** Sees only the galaxy environment + core; interacting beyond public intro prompts an unobtrusive, clean auth modal inside the workspace transition without cluttering the cosmic canvas.
- **Authenticated user:** Transitions straight from the core into their isolated Personal or Authorized Team workspace.
- **Zero data leakage:** No private tasks, memory, emails, or client names are embedded in public SSR HTML payloads when unauthenticated.
