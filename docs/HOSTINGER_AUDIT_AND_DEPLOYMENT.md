# JABZEN AI — Hostinger Read-Only Hosting Audit & Isolated Staging Plan

**Audit Date:** 2026-12-10  
**Scope:** Strictly read-only evaluation of the existing Hostinger subscription (`hostinger_premium_v3`) vs live Vercel Hobby production (`https://jabzen.com`) for **JABZEN AI (Phase 7: Digital DNA)** and future Phases 8–18.  
**Policy:** Zero DNS/nameserver changes, zero deployments, zero subscription/billing modifications (`₹0` additional spend), and zero Phase 8 work performed.

---

## 1. Audited Hostinger Subscription & Account Telemetry

Retrieved directly via read-only Hostinger MCP endpoints (`billing_subscriptions_list`, `hosting_orders_list`, `hosting_websites_list`, `hosting_databases_list`, `hosting_cron-jobs_list`, `hosting_websites_get-settings`, `hosting_get-deployment`, `hosting_datacenters_list`):

| Attribute | Observed Value |
| :--- | :--- |
| **Plan / Subscription** | **Premium Web Hosting** (`hostinger_premium_v3`), Subscription `16CXj0VJWCgt337FU` |
| **Order & Account** | Order ID `1009327402` · Status `active` · Account username `u560346101` |
| **Billing & Term** | 1-year INR (`₹5,388.00` total / renewal), `is_auto_renewed: false` (`non_renewing`), expires `2027-05-13T16:28:14Z` |
| **Domain & Mail** | `.COM Domain` (`jabzen.com`, expires `2027-05-13T16:29:21Z`) + `Starter Business Email` (`in_trial`, next billing `2027-05-14`) |
| **Server & Location** | `srv2201.hstgr.io` (`145.79.213.25`) — **Mumbai, Maharashtra, India** (`Asia/Kolkata`, `AS47583`) |
| **Websites Provisioned** | `3` websites active (`jabzen.com` [`other`], `hotpink-beaver-301120.hostingersite.com` [`wordpress`], `steelblue-wren-775149.hostingersite.com` [`wordpress`]) |
| **Subdomains / Parked** | `0` subdomains, `0` parked domains on `jabzen.com` |
| **Databases (MySQL)** | `3` MySQL DBs on `srv2201.hstgr.io:3306`, max `3,072 MB` each (`u560346101_jabzen`: `1 MB`; WP DBs: `8 MB`, `12 MB`) |
| **Cron Jobs / Notices** | `0` cron jobs configured · `0` active service notices/restrictions |
| **Hostinger SSL & Git** | `hssl` lifetime SSL active (`https_redirect: true`, expires `2027-02-07`), CDN off, Cache off. GitHub App (`Abhi-7-hub/jabzen-website`, `main` `c05622b`) auto-deploys static files to `public_html`. |

### Plan Resource Limits (`hostinger_premium_v3` / Hostinger Premium Web Hosting)
- **CPU:** `1` shared CPU core
- **RAM:** `1 GB`
- **Disk / Websites / Inodes:** `20–50 GB` NVMe (plan batch dependent), up to `3` websites (**currently 3/3 occupied**), `600,000` inodes
- **Process Ceiling (NPROC):** `80` total processes / threads (`40` entry processes), **shared across all 3 websites** on `u560346101`

---

## 2. Next.js 15, Node.js, API, Env Vars, SSE & GitHub Support

| Capability | Hostinger Premium (`hostinger_premium_v3`) Findings |
| :--- | :--- |
| **Next.js 15 & Node.js Runtime** | Hostinger changelog supports Node `18/20/22/24` + Bun + `appType: "next"` (standalone), and MCP read endpoints (`hosting_nodejs_list-environment-variables`, `hosting_nodejs_runtime-logs`, `hosting_nodejs_list-vulnerabilities`) returned `200 []` on `u560346101`. **However**, official Hostinger KB docs state managed Node.js Web Apps require **Business Web Hosting (`Unlimited`) or Cloud** plans (Premium plans commonly prompt for upgrade). Unconfirmed on `u560346101` until tested on an isolated staging slot. |
| **Environment Variables** | Supported for Node.js web apps via full-replace API (`hosting_nodejs_replace-environment-variables`, values masked on read). Next.js build-time vars (`NEXT_PUBLIC_*`) require triggering a fresh server build after edits. |
| **Server-Side APIs & Memory Budget** | Runs inside shared `1 GB RAM / 1 CPU / 80 NPROC`. A single Next.js standalone process spawns ~`10–11` threads/processes; combined with 2 existing WordPress sites, traffic bursts risk `503 Service Unavailable`. `next build` on-server inside `1 GB RAM` also risks OOM failures. |
| **SSE Streaming (`/api/ai/chat/stream`)** | Hard **120-second HTTP request timeout** on managed Node.js apps. Short responses (`6–10 s` observed) can complete, but long streams >`120 s` are terminated by Hostinger's gateway. |
| **GitHub Auto-Deploy** | Hostinger GitHub App (`019ebef8-3345-72cd-af4c-2383409571c4`) is already authorized on `Abhi-7-hub/jabzen-website`, currently tracking `main` (`c05622b`) as static HTML. |

---

## 3. Can Full JABZEN Phase 7 Run on Hostinger at ₹0 Extra Cost?

**Verdict: Not recommended for production; conditionally testable only for staging if `hostinger_premium_v3` permits `hosting_deploy` (`type: "nodejs"`).**

1. **Official Plan Gate:** Hostinger's documentation gates managed Node.js Web Apps to **Business / Cloud** tiers; if `hostinger_premium_v3` blocks Next.js builds during deployment, running JABZEN Phase 7 on Hostinger would require a paid plan upgrade (violating the `₹0` budget policy).
2. **Resource & NPROC Contention:** Sharing `1 CPU / 1 GB RAM / 80 NPROC` across Next.js 15 SSR + 2 existing WordPress sites (`3/3` website slots full) leaves minimal headroom and risks `503` errors or build OOMs.
3. **Database Dependency:** Hostinger Web Hosting only provides **MySQL 3306**, not PostgreSQL + `pgvector`. **Supabase Free Tier** remains mandatory for Auth, RLS, `pgvector` semantic search, persistent conversations, and Digital DNA.

---

## 4. Compatibility with JABZEN Architecture Layers

- **Supabase Authentication (`@supabase/ssr`):** Compatible over HTTPS (`hssl`), provided the Hostinger Node.js server handles cookies cleanly and the staging origin is added to Supabase Auth `Redirect URLs`.
- **Gemini AI (`gemini-3.5-flash-lite` & `gemini-embedding-001`):** Server-side outbound HTTPS calls work cleanly; responses completing under the `120 s` HTTP limit stream within quota.
- **Persistent Conversations & Hybrid Memory:** Fully housed in Supabase PostgreSQL + `pgvector` (`0001`–`0008`); only API execution speed (`node` SSR) depends on Hostinger CPU/RAM.
- **Digital DNA, Constitution & Capability Registry:** Deterministic server validation works identically in Node.js `22`, subject to container RAM/process stability.

---

## 5. Hostinger Premium vs Vercel Hobby Comparison

| Dimension | Vercel Hobby (`jabzen-ai` — Current Live) | Hostinger Premium (`hostinger_premium_v3`) |
| :--- | :--- | :--- |
| **Additional Cost** | **₹0/month** (Hobby free tier) | **₹0 extra** (already paid `₹5,388/yr`), **upgrade paid** if Business/Cloud required for Node.js |
| **Next.js 15 Native Support** | First-class native App Router, Edge/CDN routing, automatic `next build` | Managed standalone adapter (officially documented for Business/Cloud; `1 GB RAM` build risk) |
| **Response Speed & Observed Metrics** | Global CDN edge (`bom1` Mumbai edge). Measured live on `9bfcfec`: warm TTFT `5,652 ms`, total stream `6,107 ms`, warm hybrid memory retrieval `2,125 ms`. Cold serverless overhead observed (`8,033 ms` TTFT) + `400 ms` post-abort flush race on `verify:phase5` step 6. | Mumbai server (`srv2201.hstgr.io`, `145.79.213.25`): always-warm process avoids serverless cold start, **but** shares `1 CPU / 1 GB RAM` with 2 WP sites. |
| **Reliability & Concurrency** | High edge static caching + isolated serverless invocations (`22/22` routes live). | Shared `80` NPROC (`40` entry processes) pool; high `503` risk during concurrent SSR/API bursts. |
| **Security & Secrets** | Encrypted write-only Vercel `[SENSITIVE]` env vars, Preview Deployment Protection, HSTS/frame/CORS headers. | Masked env vars API, free lifetime `hssl`, `.htaccess` protection for static files; shared container neighbors. |
| **Scalability** | Seamless horizontal scaling (upgradeable later). | Hard ceiling on shared tier; requires Business/Cloud or KVM VPS migration for real workloads. |

---

## 6. Future Limitations (Phases 8–18)

Running on Hostinger Premium Web Hosting creates hard blockers for upcoming JABZEN Master Vision phases:
1. **Continuous Intelligence & Proactive Workers (Phases 11, 15):** Hostinger Web Hosting **prohibits always-running background daemons** and worker queues (`no background workers`); only lightweight CronJobs are supported within the `80` NPROC limit.
2. **Real-Time Voice & Emotional Context (Phase 10):** **Inbound WebSockets are unsupported** on Hostinger Web/Cloud managed Node.js apps, and SSE connections are forcefully severed at **120 seconds**.
3. **External Digital Twin Integrations (Phases 13–14):** OAuth syncs, Gmail/Calendar/WhatsApp/IGPL webhook processing, and multi-agent retries will quickly exhaust `80` NPROC and `1 GB RAM`.
4. **Commercial Multi-Tenant SaaS (Phase 18):** Cannot support multi-organization enterprise SLAs; requires Vercel Pro / cloud containers / KVM VPS when commercialized.

---

## 7. Isolated Hostinger Staging Plan (Zero Impact on Live `jabzen.com`)

Do **not** execute without explicit user approval:

1. **Free a Safe Staging Target (`3/3` Website Limit Check):**
   - `u560346101` currently has 3 websites (`jabzen.com` + `hotpink-beaver-301120.hostingersite.com` + `steelblue-wren-775149.hostingersite.com`).
   - Confirm with the user whether one unused `*.hostingersite.com` placeholder WordPress site can be repurposed as an isolated Hostinger Node.js staging target (so **zero** DNS records, Hostinger `MX` mail records, or Vercel routes on `jabzen.com` are touched).
2. **Deploy `dev/phase-7-digital-dna` Isolated Staging:**
   - Run `hosting_deploy` targeting **only** that chosen `*.hostingersite.com` staging domain from `Abhi-7-hub/jabzen-website` (`branch: dev/phase-7-digital-dna`, `type: "nodejs"`, `appType: "next"`, `nodeVersion: 22`).
   - *Gate test:* Immediately reveals whether `hostinger_premium_v3` builds Next.js 15 natively or rejects due to Business/Cloud plan restriction.
3. **Configure Staging Secrets Safely:**
   - Set only runtime/build env vars via `hosting_nodejs_replace-environment-variables` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `AI_PROVIDER`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `EMBEDDING_PROVIDER`, `GEMINI_EMBEDDING_MODEL`, rate limits). **Never upload `SUPABASE_SERVICE_ROLE_KEY`.**
   - Trigger `Start Node.js build` so `NEXT_PUBLIC_*` variables bake into the bundle, then temporarily add the staging `https://<staging>.hostingersite.com/**` URL to Supabase Auth Redirect URLs.
4. **Benchmark & Verify Parity:**
   - Run `JABZEN_TEST_BASE_URL=https://<staging>.hostingersite.com` with `verify:phase5`, `verify:phase6`, `verify:phase7`, and compare TTFB/TTFT/abort-flush reliability against Vercel Hobby (`https://jabzen.com`).
5. **Rollback Guarantee:**
   - Live `jabzen.com` DNS (`A 216.198.79.1`, `www` CNAME), Hostinger email (`MX`), and Vercel production stay 100% untouched throughout.

---

## 8. Inspected `*.hostingersite.com` Temporary Domains & Zero-Overwrite Staging Options

Read-only inspection of the `3` active websites on `u560346101` (`order_id: 1009327402`, `hostinger_premium_v3`) confirmed:

| Domain | Status & Type | Inspected Contents | Safe to Overwrite? |
| :--- | :--- | :--- | :--- |
| `jabzen.com` | `main` (`other`), `1 MB` MySQL DB | Preserved static files (`main` `c05622b`); DNS points to Vercel | **No — Do Not Touch** |
| `hotpink-beaver-301120.hostingersite.com` | `addon` (`wordpress`), `12 MB` DB, created `2026-05-21` | Live WordPress site (`HTTP 200`, `<title>Jabzen</title>`, `server: hcdn`) | **No — Active WordPress Site** |
| `steelblue-wren-775149.hostingersite.com` | `addon` (`wordpress`), `8 MB` DB, created `2026-06-16` | Default WordPress install (`HTTP 200`, `<title>steelblue-wren-775149.hostingersite.com</title>`) | **Only with explicit user approval** |

### Identified Staging Options (Awaiting Approval)
1. **Option 1 — Create Brand-New Temporary `*.hostingersite.com` Website (Preferred, Zero Overwrite, ₹0):**
   - Call `hosting_websites_create` (`order_id: 1009327402`, `type: "headless_empty"`, omit `domain` so Hostinger generates a new unused `*.hostingersite.com` subdomain).
   - **Zero existing sites overwritten**, **zero DNS/email impact**.
   - *Expected Risk:* `hostinger_premium_v3` plans often enforce a `3`-website cap (`3/3` currently used) and official Hostinger KB gates managed Node.js Web Apps to Business/Cloud plans — this single non-destructive test proves immediately whether a 4th slot + Next.js 15 Node.js deploy is allowed on your batch at `₹0`.
2. **Option 2 — Repurpose `steelblue-wren-775149.hostingersite.com` (Fallback if `3/3` Cap Hit & Explicitly Approved):**
   - If Option 1 returns a 3-website limit error and you confirm `steelblue-wren-775149.hostingersite.com` is an unused placeholder safe to replace, deploy `dev/phase-7-digital-dna` (`type: "nodejs"`, `appType: "next"`, `nodeVersion: 22`) there. Zero DNS or `jabzen.com` impact.

---

## 9. 10-Point Head-to-Head Staging Comparison Plan (Hostinger vs Vercel)

Using the identical JABZEN Phase 7 commit on `dev/phase-7-digital-dna`, **Supabase Free** backend, and isolated temporary test users (`stgA-*@jabzen-test.local`, `stgB-*@jabzen-test.local`, deleted in `finally`), no `SUPABASE_SERVICE_ROLE_KEY` uploaded to either runtime:

| # | Comparison Dimension | Measurement Protocol |
| :--- | :--- | :--- |
| 1 | **Homepage Loading Speed** | Measure cold & warm TTFB, HTML size, and chunk download timings via `curl -w` + browser DevTools (if attached). |
| 2 | **AI Time to First Token (TTFT)** | Elapsed `ms` from `POST /api/ai/chat/stream` to first `event: delta` frame across cold & warm passes (`gemini-3.5-flash-lite`). |
| 3 | **Total AI Response Latency** | Elapsed `ms` to stream completion (`event: done`) across identical English, Hindi, and Hinglish prompts. |
| 4 | **Semantic Memory Retrieval Speed** | Elapsed `ms` for `POST /api/memories/search` (`gemini-embedding-001` query embedding + hybrid `pgvector` + FTS RPC). |
| 5 | **Authentication & Session Persistence** | Verify `/api/auth/session`, PKCE `/auth/callback` redirect (staging origin added temporarily to Supabase Allowlist), reload persistence, and `/api/auth/signout` cookie clearing. |
| 6 | **SSE Streaming Reliability** | Run `verify:phase5` including step 6 **Stop/abort persistence (`status = "interrupted"` within `400 ms`)** to compare Hostinger's persistent Node process against Vercel's serverless function freeze race and Hostinger's `120 s` HTTP timeout. |
| 7 | **CPU & RAM Consumption** | Compare Vercel serverless execution behavior vs Hostinger `1 GB RAM / 1 CPU` container stability (`next build` memory usage, Node runtime logs, OOM risk). |
| 8 | **Concurrent Request Handling** | Run bounded concurrency checks (`N = 3, 5, 10` parallel `/api/health` + `/api/auth/session` + SSR requests) to test `200` vs `503 Service Unavailable` under Hostinger's shared `80` NPROC (`40` entry processes) pool. |
| 9 | **Security & Infrastructure Limits** | Compare secret masking (`[SENSITIVE]` vs `********`), response headers (`HSTS`, `X-Frame-Options`, `CSP`), and `rate-limit.ts` in-process `Map` persistence (single long-lived Node process vs stateless serverless instances). |
| 10 | **Long-Term Scalability & Cost** | Evaluate `₹0` Vercel Hobby vs Hostinger Premium (`₹5,388/yr` sunk) vs Business/VPS upgrade requirements for Phases 8–18 (WebSockets, background proactive workers, multi-tenant SaaS). |

---

## 10. Option 1 Execution Result & Verified Blocker (2026-12-10)

Executed `hosting_websites_create` (`order_id: 1009327402`, omit `domain`, empty website) with user approval to test Option 1 at `₹0` additional cost without touching any existing website:

- **Hostinger API Response:** `HTTP 422` — `"[Hosting:9999] Website limit reached"` (`correlation_id: fc7ef8a7763bb74045d5ecdbef8b4354`).
- **Verified Account Integrity:** Subsequent `hosting_websites_list` confirmed all `3` existing websites (`jabzen.com`, `hotpink-beaver-301120.hostingersite.com`, `steelblue-wren-775149.hostingersite.com`) remain untouched (`total: 3`).
- **Conclusion:**
  1. `hostinger_premium_v3` enforces a strict **`3`-website limit**; creating a new isolated 4th `*.hostingersite.com` staging site at `₹0` is **not permitted** on this plan.
  2. Consequently, the Hostinger Next.js 15 deployment and live Hostinger-vs-Vercel benchmark could **not** run without either repurposing/deleting an existing site or upgrading the plan (both disallowed without explicit approval).
  3. **Vercel Hobby (`https://jabzen.com`) + Supabase Free + Gemini Free Tier** remains the active, verified `₹0` production stack (`9bfcfec`).

### Remaining User Choices Before Proceeding
- **Choice A (Recommended):** Skip Hostinger staging, keep **Vercel Hobby + Supabase Free** as live production for https://jabzen.com, and complete the manual desktop/mobile checklist in [MANUAL_BROWSER_TESTING.md](file:///Users/abhishekpratapsingh/Documents/Codex/2026-06-09/hii/outputs/jabzen/docs/MANUAL_BROWSER_TESTING.md) before approving Phase 8.
- **Choice B (Optional Staging Only):** Explicitly approve replacing/deleting `steelblue-wren-775149.hostingersite.com` (the untouched default WordPress placeholder) to test whether `hostinger_premium_v3` accepts a Next.js 15 Node.js deploy (`hosting_deploy`) or also enforces a Business/Cloud plan upgrade gate.

