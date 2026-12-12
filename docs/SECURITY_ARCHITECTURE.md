# JABZEN AI — Security & Privacy Architecture (Updated Phase 4)

## 1. Database-Level Isolation (Supabase RLS & Least-Privilege Grants)

- **Every tenant table** (all 19 tables in `public`) enforces `ENABLE ROW LEVEL SECURITY`.
- **Internal Helpers in Non-Exposed `private` Schema (`0003_phase4_advisor_hardening.sql`):**
  - `private.is_workspace_member(ws_id)`, `private.has_workspace_role(ws_id, allowed_roles)`, `private.is_org_member(org_id)`, `private.is_org_admin(org_id)`, and `private.handle_new_user()` run with `SECURITY DEFINER`, `SET search_path = ''`, and `(select auth.uid())` InitPlan caching.
  - Because they reside in `private`, PostgREST does not expose them over `/rest/v1/rpc/*`. Direct `EXECUTE` on `private.handle_new_user()` is revoked from `PUBLIC`, `anon`, and `authenticated`.
- **`SECURITY INVOKER` Public RPCs:** `public.create_workspace_for_user(...)` and `public.match_memory_records(...)` run as `SECURITY INVOKER` with `SET search_path = ''` so PostgreSQL enforces caller RLS on every statement.
- **Role-Targeted RLS Policies:** All policies target `TO authenticated`, evaluate `(select auth.uid())` once per query, enforce `WITH CHECK` tenant checks on `INSERT`/`UPDATE`, and separate read (`SELECT`) from write (`INSERT`/`UPDATE`/`DELETE`) policies.
- **Extension Isolation:** `pgcrypto` and `vector` (`pgvector`) are isolated inside schema `extensions`.
- **Table-Level SQL Grants (`0004_phase4_table_grants.sql`):** Supabase Data API separates SQL `GRANT` privileges from RLS. New tables inherited only `TRUNCATE`/`TRIGGER`/`REFERENCES` without DML verbs for `authenticated`. Migration `0004` revokes `PUBLIC` and `anon` table access and grants least-privilege verbs to `authenticated` (`SELECT, UPDATE` on `profiles`; `SELECT, INSERT` append-only on `audit_logs`; scoped DML on tenant tables).
- **Supabase Advisor & Live Auth Test Status (Post-`0005`):** `0` Security `ERROR`/`WARN`s; `0` Performance `WARN`s; `41` `unused_index` `INFO` notices (justified and preserved because all tables currently hold `0` rows). Rolled-back positive and negative SQL authorization tests verified `private.handle_new_user()`, `SECURITY INVOKER` `create_workspace_for_user()`, `memory_records` CRUD, append-only `audit_logs`, cross-tenant denial, shared `viewer` RBAC limits, and `anon` lockout.

---

## 2. Application & Auth Boundary Hygiene

- **HTTP Security Headers (`next.config.ts`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), geolocation=(), microphone=(self)`.
- **Open-Redirect Prevention:** `src/lib/security/redirect.ts` (`safeRedirectPath`) validates `/auth/callback` `next` targets to allow single-slash relative paths only.
- **Fail-Closed API Guards (`src/lib/auth/guards.ts` & `src/lib/env.ts`):** Protected routes call `supabase.auth.getUser()` server-side (`HTTP 401`), verify workspace roles (`HTTP 403`), check `resolveLearningConsent` scoped to the active workspace, and return `HTTP 503` when `.env.local` is unconfigured. `src/lib/env.ts` validates environment variables per field (`parseServerEnv`) so one malformed optional variable never resets valid credentials. `src/middleware.ts` refreshes auth cookies on page routes while excluding `/api/*` to prevent duplicate per-request auth round-trips.
- **Secret Hygiene:** `.env`, `.env.local`, and `.env.*.local` are excluded from Git (`.gitignore`) and blocked in `.htaccess` (alongside `supabase/`, `src/`, `docs/`, `node_modules/`). `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and `OPENAI_API_KEY` remain strictly server-only.

---

## 3. Dependency & Vulnerability Audit Status (Phase 4)

- **Resolved:** Upgraded `eslint` from `8.57.1` to `9.x` (`eslint.config.mjs` flat config) without breaking Next.js 15, eliminating all **5** dev-only `glob`/`rimraf`/`flat-cache`/`eslint` moderate advisories (`npm audit` dropped from 7 -> 2 advisories).
- **Remaining (Documented Mitigation):** 2 advisories (`1 moderate` on `next`, `1 high` on bundled `postcss <=8.5.22`) originate inside `next@15.5.29`'s internal `postcss` copy; upstream remediation requires a breaking major upgrade to `next@16.5.1`.
  - **Exploitability Assessment:** Very low in current JABZEN AI architecture—PostCSS runs strictly at build time on developer-authored CSS (`globals.css` + Tailwind), never parsing untrusted user CSS strings at runtime.
  - **Mitigation Plan:** Evaluate upgrading to Next.js 16 on an isolated test branch once ecosystem dependencies stabilize, prior to commercial SaaS launch (Phase 13).

---

## 4. Phase 5 Conversation, Streaming & Prompt-Boundary Hardening

- **Migration `0006_phase5_conversations_hardening.sql`:** Adds `status` (`streaming | completed | interrupted | error`), `client_request_id`, and `metadata` to `public.conversation_messages`, partial unique deduplication index `idx_conv_messages_dedup`, listing/ordering indexes, and `private.bump_conversation_updated_at()` (`SECURITY DEFINER`, `SET search_path = ''`, revoked from `PUBLIC`, `anon`, and `authenticated`).
- **Post-`0006` Supabase Advisor Status:** `0` DB schema/RLS/function `ERROR` or `WARN` findings; `1` Auth warning (`auth_leaked_password_protection` — HaveIBeenPwned password check currently disabled in Supabase Auth settings); `9` Performance `unused_index` `INFO` notices (including the two new Phase 5 conversation indexes because persistent tables start empty).
- **Untrusted Context & XSS Defense:** `src/lib/ai/context-builder.ts` isolates `personal` and `professional` workspaces strictly by `(workspace_id, user_id)` and wraps retrieved memory content inside `<retrieved_workspace_memories trust="untrusted_data">` boundaries with explicit prompt-injection guardrails. `src/components/workspace/MarkdownMessage.tsx` renders Markdown purely via React nodes (never `dangerouslySetInnerHTML`) with an `http:`/`https:`/`mailto:` URL protocol allowlist.
- **Verified Live Checks:** `npm run test:security`, `npm run test:phase5`, `npm run verify:rls`, and `npm run verify:phase5` (cookie-authenticated multi-tenant CRUD, workspace boundary memory isolation, multi-turn recall, mid-stream abort `'interrupted'` recovery, duplicate-free retry, and RLS leakage checks).

---

## 5. Phase 6 Semantic Memory & Credential Hardening (`0007` Applied `20261209193314`)

- **RLS & `SECURITY INVOKER` Retrieval:** `public.memory_proposals` enforces RLS (`user_id = (select auth.uid()) AND private.is_workspace_member(workspace_id)`) with least-privilege `authenticated` grants. `public.search_memories_hybrid` and `public.mark_memories_retrieved` execute strictly as `SECURITY INVOKER` (`prosecdef = false`, `SET search_path = ''`, revoked from `PUBLIC, anon`) so Supabase tenant and `private` visibility policies always hold without service-role bypass.
- **Post-`0007` Supabase Advisor Status:** `0` DB schema/RLS/function findings; `1` pre-existing Auth warning (`auth_leaked_password_protection`); `16` Performance `unused_index` `INFO` notices (empty tables / new Phase 6 indexes; `0` missing FK index warnings).
- **Incompatible Vector Guard:** `search_memories_hybrid` only computes cosine distance when `m.embedding_model` matches the query embedding model, and `OllamaEmbeddingAdapter` / `formatVectorLiteral` reject non-`768` vectors.
- **Sensitive Credential Blocker (`src/lib/ai/embeddings/credential-guard.ts`):** Blocks API tokens (`AIza`, `sk-`, `sb_secret_`, `ghp_`), JWTs, private key blocks, and inline password/OTP/PIN assignments before DB persistence or cloud embedding calls.
- **Hard Deletion Guarantee:** Deleting a `memory_records` row deletes the record and its `embedding` vector in the same row, immediately removing it from `HNSW` and full-text retrieval while leaving original `conversation_messages` untouched.
- **Pre-Existing Unresolved Advisories:** `auth_leaked_password_protection` (Supabase Auth WARN) and 2 build-time `next@15.5.29`/`postcss` npm advisories remain documented and unchanged (never falsely marked resolved).

---

## 6. Phase 7 Digital DNA, Experience & Evolution Hardening (`0008` Applied `20261210035734`)

- **Immutable Constitution Enforcement:** `JABZEN_CONSTITUTION` is deep-frozen in memory and verified via SHA-256 (`verifyConstitutionIntegrity()`). Both TypeScript policy validation (`validateEvolutionPatchPolicy`) and PostgreSQL `CHECK` constraints (`0008_phase7_digital_dna.sql`) reject patches touching `core_dna`, `safety_dna`, `permissions`, `disable_audit`, or `evolution_autonomy_level > 2`.
- **Feedback & Proposal Isolation & Advisors:** `public.experience_events`, `public.evolution_proposals`, and `public.evaluation_runs` enforce RLS (`user_id = (select auth.uid()) AND private.is_workspace_member(workspace_id)`), `authenticated`-only least-privilege grants, partial deduplication indexing, and credential scrubbing via `inspectSensitiveMemoryContent`. Post-`0008` Supabase Advisors show `0` DB schema/RLS/function findings (`23` public RLS-enabled tables, `0` missing FK index warnings).
- **Supabase Advisor & Npm Audit Remediation Plan (Confirmed via Current Supabase Docs):**
  - `auth_leaked_password_protection`: Official Supabase Password Security documentation confirms HaveIBeenPwned leaked-password checking requires the **Supabase Pro Plan or above** (`$25/mo`). Under the approved ₹0 Phase 7 budget, this remains an accepted Free-Tier limitation mitigated by `minLength=8` enforcement + passwordless **Magic Link (OTP)** default login, scheduled for activation in **Phase 18 (Commercial SaaS Readiness)**.
  - `next@15.5.29` / bundled `postcss` (2 npm audit advisories — 1 moderate, 1 high): `npm audit fix --force` would force a breaking upgrade to `next@16.5.1`. Exploitability remains very low (PostCSS compiles build-time CSS only, never untrusted runtime CSS strings). Remediation is scheduled as a separate reviewed major Next.js 16 upgrade chore outside Phase 7.
