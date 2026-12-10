# JABZEN AI — Permanent Development Control System

**Last Updated:** 2026-12-10  
**Primary Development Agent:** **Antigravity** *(OpenAI Codex Cloud integration postponed per owner instruction)*  
**Current Branch:** `dev/phase-7-digital-dna` (live production deploy commit `9bfcfec`; Phase 7 truncation/drafting/identity fixes awaiting redeploy approval; `main` untouched at `c05622b`)  
**Master Product Identity:** **JABZEN — Human-Centric Continuously Evolving Intelligence** (`Born with a purpose. Built to evolve.`)  
**Budget & Billing Policy:** Strict **₹0 additional spend** (`Vercel Hobby` + `Supabase Free` + `Gemini Free Tier`). Zero paid upgrades, zero billing activation, zero Hostinger site deletions or DNS changes without explicit owner sign-off.

---

## 1. Master Progress Ledger (Phases 1–18)

| Phase | Scope | Status | Verification Proof |
| :--- | :--- | :--- | :--- |
| **1–3** | Galaxy Canvas, 9-state Living Core, native `<dialog>` workspace, Return-to-Core, reduced-motion, mobile & accessibility | **Completed** | Live on `https://jabzen.com` + unit checks |
| **4** | Supabase Free PostgreSQL + RLS (`0001`–`0005`), `@supabase/ssr` auth, Personal/Professional workspaces, provider-independent AI adapters | **Completed** | `test:security` (`8/8`), `verify:rls` |
| **5** | Persistent conversations (`0006`), real SSE streaming, Stop/Retry, deduplication, untrusted context fencing | **Completed (Live Serverless Caveat)** | `test:phase5` (`5/5`), local `verify:phase5` (`7/7` pass), 10 manual tests user-accepted; *note: Vercel live abort-flush check (`step 6` `400 ms` wait) lagged under serverless* |
| **6** | `pgvector` semantic memory (`0007`), `gemini-embedding-001` (`768`-dim), hybrid search, Remember/Forget, consent proposals, credential guard | **Completed & Live Verified** | `test:phase6` (`5/5`), live `verify:phase6` (`PASS`), 12 manual tests user-accepted |
| **7** | Digital DNA (7 layers), Constitution `v1.0.0` (`SHA-256`), Creator Lineage + `<verified_session_identity>`, Complete Email Drafting (`4096` tokens / `512` thinkingBudget / EOF SSE flush), Evolution (`0–2`) | **NOT Fully Accepted — Fixes Verified Locally, Pending Prod Redeploy & Re-Test** | `test:phase7` (`6/6`); local verification resolved truncation (`1255` chars `truncated:false`), email drafting, Gmail honesty, Hinglish creator identity (`2667 ms` TTFT) & anti-spoofing; awaiting prod redeploy + user manual acceptance |
| **8–18** | Human Behaviour Engine (`Phase 8`) through Commercial SaaS (`Phase 18`) | **Blocked Until Phase 7 Gate Approved** | See [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md) |

---

## 2. Active Hosting Stack, Billing Verification & Hostinger Compatibility Limitations

### Active Stack (Approved Option A — ₹0 Additional Spend Verified 2026-12-10)
- **Live Frontend & Serverless Runtime:** **Vercel Hobby** (`jabzen` team, project `jabzen-ai`), serving `https://jabzen.com` (`A 216.198.79.1`), `https://www.jabzen.com` (`CNAME 317bef55abbae5a4.vercel-dns-017.com`), and `https://jabzen-ai.vercel.app`.
- **Database, Vector Search & Auth:** **Supabase Free Tier** (`nppfnoymlbnrfgprfehe`, region `ap-south-1` Mumbai, Postgres `17.12.0.002`, `ACTIVE_HEALTHY`, migrations `0001`–`0008`, `23` RLS-enabled `public` tables).
- **AI & Embeddings:** **Google Gemini Free Tier** (`gemini-3.5-flash-lite` + `gemini-embedding-001`).
- **Billing Audit Confirmed:**
  - **Vercel:** Hobby tier (`₹0/mo`).
  - **Supabase:** Free tier (`₹0/mo`).
  - **Hostinger:** Existing pre-paid subscriptions only (`Premium Web Hosting` `₹5,388/yr` `non_renewing` exp `2027-05-13`; `.COM Domain` `non_renewing` exp `2027-05-13`; `Starter Business Email` `in_trial`), zero upgrades or add-on billing triggered.

### Hostinger Compatibility Limitations (`hostinger_premium_v3`, Future Reference)
Inspected read-only via Hostinger MCP on account `u560346101` (`order_id: 1009327402`, server `srv2201.hstgr.io` `145.79.213.25` Mumbai):
1. **Hard 3-Website Cap (`3/3` Used):** `hosting_websites_create` failed with `HTTP 422 [Hosting:9999] Website limit reached` (`correlation_id: fc7ef8a7763bb74045d5ecdbef8b4354`). Existing sites (`jabzen.com` static preview + `hotpink-beaver-301120.hostingersite.com` + `steelblue-wren-775149.hostingersite.com`) are preserved untouched.
2. **Plan & Runtime Restrictions:** Hostinger KB gates managed Node.js Web Apps to Business/Cloud tiers; `hostinger_premium_v3` provides `1` shared CPU core, `1 GB RAM`, `80` NPROC (`40` entry processes) shared across all `3` sites, MySQL-only databases (no PostgreSQL/`pgvector`), a strict **`120 s` HTTP timeout** (truncates long SSE streams), **no inbound WebSockets**, and **no always-on background workers/daemons** — blocking Phase 10 live voice WebSockets and Phase 15 proactive background intelligence.
3. **Rule:** Keep `jabzen.com` pointed to Vercel and preserve all Hostinger `MX` records (`mx1.hostinger.com`, `mx2.hostinger.com`), nameservers (`cosmos.dns-parking.com`, `nova.dns-parking.com`), and existing Hostinger websites.

---

## 3. Pending Tasks & Active Blockers (Pre-Phase 8 Exit Gate)

| Priority | Item | Owner | Status / Impact |
| :--- | :--- | :--- | :--- |
| **P0** | **Deploy Phase 7 Truncation / Email Draft / Creator Identity Fixes** | Assistant (after user approval) | Fixes committed locally (`dev/phase-7-digital-dna`) and verified on local build (`localhost:3005`); awaiting user approval to redeploy to `https://jabzen.com`. |
| **P0** | **Manual Desktop & Mobile Browser Re-Verification** ([MANUAL_BROWSER_TESTING.md](MANUAL_BROWSER_TESTING.md)) | User | Pending after Phase 7 fix redeploy (`PHASE 7 NOT ACCEPTED YET`): re-verify full responses, complete email drafts, creator recognition, Hinglish, mobile (`<= 390px`), and Safari cache. Required before Phase 8. |
| **P0** | **Rotate Exposed Keys & Set Immutable Creator UUID** (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `JABZEN_CREATOR_USER_ID`) | User + Assistant sync | `.env.local` hashes (`71e4fadb`, `b583c4c9`) still pre-rotation; `JABZEN_CREATOR_USER_ID` slot added on line 33. Generate new keys in Supabase/Google AI Studio, copy personal owner UID from Supabase Users, save all 3 in `.env.local`, then trigger Vercel env sync + redeploy. |
| **P1** | **Disable Public Supabase Signups (`disable_signup: false`)** | User | Live Supabase Auth currently allows public signups. Toggle **Allow new users to sign up** to OFF after verifying owner sign-in on `https://jabzen.com` to protect free-tier quota. |
| **P2** | **Vercel Serverless SSE Abort Flush Timing** | Phase 8 / Infra | `verify:phase5` step 6 (`abortAfterDeltas: 1` + `400 ms` poll) returned `status="streaming"` on Vercel serverless vs passing on local Node (`localhost:3000`). Candidate for Next.js `after()` / explicit stream cancel flush. |
| **P3** | **Deferred Dependency / Pro-Tier Advisories** | Backlog / Phase 18 | `auth_leaked_password_protection` (Supabase Pro+ required); `next@15.5.29` PostCSS build-only audit advisories (deferred Next.js 16 major upgrade chore); in-memory `rate-limit.ts` per serverless instance limitation. |

---

## 4. Technical Decisions Ledger

1. **Vercel Hobby + Supabase Free as Primary Environment (Option A):** Zero additional cost, native Next.js 15 App Router + Edge CDN, isolated serverless scaling, and Mumbai (`ap-south-1` / `bom1`) proximity.
2. **Legacy Mixed-Case Scope Backward Compatibility:** `WorkspaceScopeSchema` (`src/lib/validation/phase4.ts`) normalizes `"Personal"`/`"Professional"` to lowercase via `z.preprocess` before strict `z.enum` validation, protecting `/api/ai/chat` and `/api/workspaces` against stale cached callers.
3. **Strict Client Workspace Switching (`JabzenUniverse.tsx`):** Prevented UI `Personal`/`Professional` toggle from writing into the `Personal` DB workspace when no `Professional` workspace exists yet; made switcher accessible on mobile (`flex`).
4. **Zero Secret Client Bundling (`workspace-data.ts`):** Exported only `featuredCaseStudy` and `brandsAndCollaborations` from `PORTFOLIO_DATA`, keeping legacy `firestorePortfolioDatabase` out of `.next/static` while preserving `portfolio-archive/` and JSON files intact.
5. **`main` Branch Preservation:** Live preview deployments run from `dev/phase-7-digital-dna`; `main` stays untouched at `c05622b` until explicit user merge sign-off.
6. **Phase 7 Root-Cause Fixes (`2026-12-10`):**
   - `gemini.ts` / `orchestrator.ts` / `JabzenUniverse.tsx`: Raised `maxOutputTokens` to `4096`, set `thinkingBudget: 512` (cutting `gemini-3.5-flash-lite` TTFT from `11,092 ms` to `1,975–2,667 ms` with automatic `400`-fallback if omitted), prioritized `gemini-flash-lite-latest` ahead of `gemini-3.1-flash-lite`, set `maxDuration = 60`, and added EOF `decoder.decode()` + trailing `sseBuffer` flush on both backend and frontend.
   - `registry.ts` / `cognitive-pipeline.ts`: Separated in-chat text drafting (`writing_or_drafting`) from Gmail send/inbox integrations (`integration_gmail`), preserving honest refusal of Gmail sends while guaranteeing complete email drafts.
   - `constitution.ts` / `cognitive-pipeline.ts` / `stream/route.ts`: Added creator provenance (`Abhishek Pratap Singh`) to Core DNA and server-only immutable owner UUID verification (`JABZEN_CREATOR_USER_ID` checked via `crypto.timingSafeEqual`, transmitting zero email/UUID/displayName PII to external AI providers); enforced `status = "interrupted"` whenever `truncated === true` or `finishReason === "MAX_TOKENS"` so truncated replies are never saved or emitted as `completed`.
7. **Primary Agent Policy:** Continue active development with **Antigravity**; OpenAI Codex Cloud integration is postponed until Phase 7 acceptance and future owner directive.

---

## 5. Measured Performance Standards & Production Baseline (`2026-12-10`)

Verified on live `https://jabzen.com` (commit `9bfcfec`):

| Metric | Observed Measurement | Target Standard (Free-Tier Baseline) |
| :--- | :--- | :--- |
| **Homepage HTML (`/` GET)** | `0.677–0.821 s` (`7,489 B`, HTTP `200`) | `< 1.5 s` TTFB over CDN |
| **Bounded Concurrency (`N=5`)** | `5/5` HTTP `200` in `2,274 ms` (`/`, `/api/health`) | `100%` HTTP `200`, zero `503` |
| **Memory Create + Embed (`gemini-embedding-001`)** | `5,635 ms` (`status: indexed`, `768`-dim) | `< 8.0 s` incl. external Gemini embed |
| **Hybrid Memory Retrieval (`/api/memories/search`)** | `2,125 ms` warm (`6,768 ms` cold, `1` hit) | `< 3.0 s` warm / `< 8.0 s` cold |
| **AI Stream TTFT (`gemini-3.5-flash-lite`)** | `2,667–3,951 ms` locally post-fix (`1,975 ms` direct API with `thinkingBudget: 512`); pre-fix Vercel cold `8,033 ms` / warm `5,652 ms` | `< 3.5 s` warm TTFT |
| **AI Total Stream Latency (full email / multi-turn)** | `12,142 ms` (`1,255` chars complete email draft, `truncated: false`); `3,286–8,140 ms` Hinglish turns | `< 12.0 s` standard turn, zero mid-sentence truncation |
| **Security & Regression Baseline** | `test:security` `8/8`, `phase5–6` `5/5` each, `phase7` `6/6`, `tsc` / `eslint` `0` errors, `0` secrets in `.next/static` | `100%` pass on every commit |

---

## 6. Codex Cloud / Autonomous Agent Protocol

1. **Before Coding Any New Phase:** Read `AGENTS.md`, `docs/JABZEN_MASTER_VISION.md`, `docs/DIGITAL_DNA_ARCHITECTURE.md`, and this Control System.
2. **Pre-Phase 8 Gate:** Wait for explicit user confirmation that manual browser testing (`docs/MANUAL_BROWSER_TESTING.md`) is accepted before starting Phase 8.
3. **Per-Change Mandatory Verification:** Always run all 4 unit suites, `typecheck`, `lint`, `npx eslint .`, `npm run build`, and verify `.next/static/` contains zero secrets (`sb_secret_`, `AIzaSy`, `AQ.`) before proposing deployment.
4. **Live Testing Support:** `npm run verify:rls`, `verify:phase5`, `verify:phase6`, and `verify:phase7` accept `JABZEN_TEST_BASE_URL` (default `http://localhost:3000`, or staging/preview URLs) and automatically clean up synthetic test accounts.
5. **Non-Negotiable Safety Locks:** Never mutate `core_dna`/`safety_dna`, never use `SUPABASE_SERVICE_ROLE_KEY` in request handlers, never modify DNS/Hostinger sites/`main`, and never activate billing.
