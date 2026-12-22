# Phase 7 acceptance and Phase 8 readiness

## 22 December 2026 — current checkpoint

**PHASE 7 INCOMPLETE — BLOCKERS LISTED.** Baseline `afc1ac0c99a72847bb94d88e3a0a71b27e12be83`; new isolated branch `codex/phase7-acceptance-audit`. Do not redeploy the existing baseline, repeat 0010, reinstall the phone app, or clear its data.

- **PASS (live):** Vercel production alias jabzen.com resolves to READY `dpl_7cj4K7jLfhkh7g5jEFxWrALnbnUU` at afc1ac0; same SHA reported by mobile health. Previous READY production rollback candidate `dpl_85RKUGT8v3fus6tBE9JvGeZu7aog` requires suitability review and explicit approval before use. Health, mobile health and auth/config returned 200; unauthenticated session returned 401. Health reports configured Supabase, available Gemini, valid constitution; this is not a completed model conversation.
- **PASS (live metadata):** production auth/config points to `nppfnoymlbnrfgprfehe`, healthy ap-south-1 PostgreSQL 17.12.0.002. All 10 migrations through android_sync_0010 exist, 24/24 public tables have RLS enabled. Public auth settings (updated after owner configuration): Google enabled, email enabled, signup enabled. Security Advisor reports leaked-password protection disabled; historical credential exposure/revocation remains UNVERIFIED. No DB or Auth mutations.
- **PASS (live OAuth preflight, later owner configuration):** owner created OAuth consent configuration and a web application client in the existing Google Cloud project, then enabled Supabase Google provider privately. Public settings returned HTTP 200 with Google=true, email=true and signup enabled. The S256 authorize request with the Android callback returned HTTP 302 to accounts.google.com with the correct Supabase callback and a nonempty client ID. No secrets or OAuth state recorded. Owner reported successful website sign-in with a screenshot showing the personal owner workspace. Read-only Supabase identity query independently verified linked Google identity, verified email, exact existing creator UID, exactly one matching account and Google last_sign_in_at on 22 December 2026 at 13:17 IST. Web owner account continuity PASS. Android login, session renewal and Google audience test-user list not independently verified.
- **FAIL (live Android App Links):** production association still returned 404; preview association returned 401 to an anonymous request because of Vercel protection. Do not publish a debug signer on production or disable global protection. Existing Android source has the production host and exact callback hardcoded; the preview does not yet establish an on-device verified link. Google Cloud console inspection was unavailable because private-account access was not authorized. Next: verify Google consent audience and test the actual existing-account login without changing the account or offline queue. Review release signer/data-preserving upgrade or a separate public test host with a scoped debug build and approved exact redirect.
- **PASS (local synthetic):** added disabled-Google preflight response (503, GOOGLE_PROVIDER_DISABLED) and fail-closed production association for the known Studio debug signer; all 62 regression/corrective tests, production build, typecheck and ESLint passed. Homepage 36.8 kB, first-load JS 140 kB. No known Supabase secret/Gemini API-key pattern found in built static JS; scan is not proof of absolute absence. Loopback tests cover S256, refresh, replay, consent, RLS fixtures, workspace isolation, revisions/tombstones, DNA conflicts and simulated SSE. No production credentials used. Not deployed. Branch opts out of automatic Git deployments.
- **PASS (historical artifact check):** supplied Android ZIP SHA-256 matches pre-patch b82930292a64ed02e5c033fe548f1a94c25a684e1996ceb755a3a77b609fabf3. Room v4 patch apply and reverse-check passed on separate disposable copy; manifest and callback target jabzen.com, appId com.aistudio.jabzenai.kvxqrm, SDK 24/36, migrations 1→2→3→4 registered. This is not the later Studio 46-test APK. Android SDK/ADB absent here; no new APK compiled, latest signer/archive/device not verified.
- **BLOCKED:** Android Google/magic-link auth, refresh/logout and cross-device UID continuity; App Links; physical upgrade/backup/signer and ~49-item offline queue reconciliation; cross-device memory/history/task/DNA/consent and voice/hardware/device actions; real authenticated multilingual Gemini timing, production isolation canaries and mobile/browser acceptance. Local fixtures do not substitute. Obtain latest post-patch Studio export/APK/test report or inspect the connected device with owner approval. Verify device backup and account/workspace-specific consent before any upload. Do not move guest records to a signed-in account automatically.
- **Performance:** isolated public health probe sample 2.9–5.6 seconds through this environment; no real model TTFT, completion or reliable production latency benchmark. Preserve free tier, public signup, approved monochrome UI and master vision.

**Next checkpoint:** owner web Google login verified; establish verified release identity/test host and then authenticated physical Android tests using controlled records; review credential rotation, sign off exact final revision and obtain separate deployment approval. Production application deployment and database records unchanged by this audit; the owner has enabled Google OAuth. Keep Phase 8 closed.

**Hold production.** The combined web and API candidate on `codex/phase7-final` joins backend `c70dcfd` and Antigravity frontend `2446972`. Both descend from `0229cfe`. The Studio Room v3 export and physical device evidence are outstanding.

## Combined candidate evidence

- Production build passed. Next.js reports 36.8 kB for the homepage and 140 kB of first-load JavaScript, down from 125 kB and 228 kB.

- 26 phase checks and 33 corrective checks passed with the existing lockfile. Repository lint and TypeScript passed. The database tests used an isolated PGlite database with synthetic users. No production SQL was run.
- A second user in the same test workspace could not read the first user's private semantic recall results, conversations, DNA or deletion receipts. Retrieval did not advance the memory revision. Task deletion, stale writes, replay and conflicts were exercised.
- The web and Android API adapters consumed the same simulated saved response, using one request ID and suppressing a repeated device action. The Android client binary was not involved.
- Chromium and a loopback identity provider exercised Google and email-link S256 flows, callback cookies, the same account and workspace, and public signup when Google is unavailable. Testing included the optional per-flow identifier. Enable NEXT_PUBLIC_JABZEN_PKCE_FLOW_IDS only where the Supabase redirect rules allow the sb_flow_id query. Keep exact callback rules unchanged elsewhere.
- Browser fixtures exercise workspace entry, delayed history, pre-metadata failure, retry with the original request ID, streamed text, return to core and viewport overflow at widths 320, 390 and 1366. These checks use synthetic sessions.
- Live Gemini and real provider acceptance remain open. Never copy a production secret into this document, client, logs or chat.

## Infrastructure

- Public reads of /api/health and /api/v1/health returned 200. Session without credentials returned 401. The v1.1.0 response did not identify the deployment SHA. Match the production domain alias to the deployment ID, Git commit, linked Supabase project and known-good rollback target in Vercel before promotion.
- The connected Supabase ledger already has 0009 (phase7_corrective, 20261212150231) and 0010 (android_sync_0010, 20261213134117). Both chat and evolution functions, four revision triggers and four sync indexes were present. Do not replay either migration. No new SQL needed.
- The live Android association URL returned 404. Configure JABZEN_ANDROID_APPLICATION_ID from the installed application's applicationId and JABZEN_ANDROID_CERT_SHA256 from the trusted distribution signing certificate, colon-separated hex. Never use the APK digest, upload key or a debug certificate for production. Check /.well-known/assetlinks.json for HTTPS 200 JSON without redirects. Verify the exact callback https://jabzen.com/android/auth/callback in Supabase's redirect allowlist and the manifest. For debug tests use a separate test host and matching certificate.
- Provider-side revocation and replacement of previously reported exposed Gemini and possibly privileged Supabase credentials remain unverified. Confirm key status without exporting values. Require evidence of a restorable backup and rollback ownership. Preserve public signup and zero additional billing.

## Physical Android acceptance

Record the exact APK hash, app version, device and OS, backend SHA and each result. Use test accounts and controlled data. Follow [Room v3 contract](android/ROOM_V3.md).

1. Upgrade in place with an offline queued edit. Restart and confirm retained data, encrypted session and queue.
2. Sign in via Google and magic link using existing website accounts. Confirm matching user and workspace IDs. Verify refresh after expiry and a single retry.
3. Switch users and workspaces offline and online. Confirm no previous account history, memory or queued writes appear in the new scope.
4. Send turns in both directions. Interrupt and retry once. Verify exactly one answer, matching history and no repeated device action.
5. Verify consent, remember, recall, forget and denial. Change web preferences, edit DNA offline, then confirm conflicts preserve unsent changes. Submit the original server updated_at on PUT.
6. Create, edit, complete and delete tasks offline. Verify resync, stale edit rejection and no resurrected rows. Deny device permissions and verify emergency stop.
7. Test Hindi, English and Hinglish with live Gemini. Record first-token and completion times, complete final sentences and interruption behavior. Run the synthetic verify:gemini suite with a securely configured free-tier test credential. Never run account-creating verify scripts on production.

## Approval sequence

Obtain clean Room v3 sources and the 36-test report, compare them with the Android contract and rerun Gradle, lint and device checks. Repeat the affected checks if the Android handoff changes the combined tree. Resolve credential status and review device evidence. Obtain separate approval for any newly required production migration and explicit deployment approval for the exact final SHA. Confirm authenticated canaries and owner acceptance after release. Keep Phase 8 closed until Phase 7 acceptance is recorded and the owner authorizes the next phase.

## Phase 8 entry record

Status remains blocked. Preserve the approved [Master Vision](JABZEN_MASTER_VISION.md), [constitution](JABZEN_INTELLIGENCE_CONSTITUTION.md), monochrome UI, consent decisions, user-owned data and zero-spend constraint. No Phase 8 implementation, feature flag or database change is included.

| Evidence for owner review | Current status |
| --- | --- |
| Web and API baseline | Record the exact tested merge SHA from GitHub |
| Device baseline | Awaiting Room v3 source revision, signer, APK hash and physical checklist |
| Model baseline | Awaiting real completion quality and timing across English, Hindi and Hinglish |
| Security | Awaiting provider-side credential status and verified owner binding |
| Release | Awaiting verified target, rollback reference, explicit deployment approval and post-release checks |
| Phase 7 acceptance and Phase 8 start | Separate owner decisions pending |

After acceptance, use the accepted SHA as the baseline for a separate branch. Carry forward the isolation tests and recorded latency and quality measurements. Any regression in identity isolation, consent, memory deletion or queued-write preservation blocks advancement.
