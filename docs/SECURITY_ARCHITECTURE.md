# JABZEN AI — Security & Privacy Architecture (Updated Phase 4)

## 1. Database-Level Isolation (Supabase RLS)

- **Every tenant table** (`profiles`, `organizations`, `workspaces`, `workspace_memberships`, `conversations`, `conversation_messages`, `projects`, `tasks`, `goals`, `daily_routines`, `relationships`, `memory_records`, `consent_records`, `integration_permissions`, `audit_logs`) enforces `ENABLE ROW LEVEL SECURITY`.
- Helper functions (`public.is_workspace_member(ws_id)` and `public.has_workspace_role(ws_id, allowed_roles)`) evaluate `auth.uid()` inside PostgreSQL so cross-tenant reads/writes are rejected at the database engine layer even if application logic has a bug.
- Personal memories (`visibility = 'private'`) are readable **only** when `owner_id = auth.uid()`.
- Server routes verify sessions via `supabase.auth.getUser()` (server-checked JWT), never trusting unverified client tokens.

---

## 2. Secret & Credential Hygiene

- `.env`, `.env.local`, and `.env.*.local` are excluded from Git in `.gitignore` and blocked from HTTP access in `.htaccess`.
- Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (explicitly designed for browser RLS clients) use `NEXT_PUBLIC_`.
- `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, and OAuth tokens are strictly server-only (`process.env`).
- Never paste secrets into chat prompts or commit real keys into `.env.example` or `portfolio-data.json`.

---

## 3. Dependency & Vulnerability Audit Status (Phase 4)

- **Resolved:** Upgraded `eslint` from `8.57.1` to `9.x` (`eslint.config.mjs` flat config) without breaking Next.js 15, eliminating all **5** dev-only `glob`/`rimraf`/`flat-cache`/`eslint` moderate advisories (`npm audit` dropped from 7 -> 2 advisories).
- **Remaining (Documented Mitigation):** 2 advisories (`1 moderate` on `next`, `1 high` on bundled `postcss <=8.5.22`) originate inside `next@15.5.29`'s internal `postcss` copy; upstream remediation requires a breaking major upgrade to `next@16.5.1`.
  - **Exploitability Assessment:** Very low in current JABZEN AI architecture—PostCSS runs strictly at build time on developer-authored CSS (`globals.css` + Tailwind), never parsing untrusted user CSS strings at runtime.
  - **Mitigation Plan:** Evaluate upgrading to Next.js 16 on an isolated test branch once ecosystem dependencies stabilize, prior to commercial SaaS launch (Phase 13).
