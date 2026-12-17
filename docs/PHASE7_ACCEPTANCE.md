# Phase 7 acceptance and Phase 8 readiness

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
