# Phase 7 acceptance and Phase 8 readiness

**Hold release.** This branch extends backend commit `08fd68d`. Antigravity reported `2446972` on `dev/frontend-phase7-ux` from `0229cfe`. Neither ref resolved in the shared repository. Obtain the branch or patch, verify ancestry and review the actual changes before merging. Retest the authenticated race, stream, retry, scrolling, keyboard and reduced-motion behavior. Compare the built homepage with the reported 36.4 kB route and 139 kB initial load. Record the combined Git SHA.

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

Obtain clean Room v3 sources and the 36-test report, compare them with the Android contract and rerun Gradle, lint and device checks. Run npm ci, typecheck, phase and corrective tests, production build and isolated integration checks on the combined tree. Resolve credential status and review device evidence. Obtain separate approval for any newly required production migration and explicit deployment approval for the exact final SHA. Confirm authenticated canaries and owner acceptance after release. Keep Phase 8 closed until Phase 7 acceptance is recorded and the owner authorizes the next phase.
