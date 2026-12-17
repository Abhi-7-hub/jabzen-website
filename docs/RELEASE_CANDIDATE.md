# JABZEN Phase 7 release candidate

Use the [current acceptance record](PHASE7_ACCEPTANCE.md) and [Room v3 integration contract](android/ROOM_V3.md). The database already records 0009 and 0010. Never replay them. Deployment is on hold.

## Historical record · 2026-12-13

Hold production. The local codex/jabzen-release branch contains GitHub codex/android-backend-integration 6a2c3b9dec838b41d7b0eedf4a691390e184bb19 and approved 2c59c30. Pin the reviewed tip with git rev-parse HEAD. No backend route, library or SQL differences from that backend base. Automatic Vercel deployment is disabled in repository configuration for the integration, monochrome and candidate branches. Confirm provider settings separately.

## Fresh local evidence

- Node 22 production build, typecheck, Next lint and repository ESLint passed. The 25 phase tests and 18 corrective tests passed, including three Android/web vector comparisons.
- Loopback auth, PostgREST and PostgreSQL with existing 0010, RLS on sync_tombstones and four enabled android_revision triggers. All five verify suites passed (android, phase5, phase6, phase7, rls). The provider and embeddings used local fixtures. UUID recognition, scoped consent and recall, evolution, SSE recovery, action reports, replay, conflict and deletion checks do not establish real model or hardware performance.
- Chromium also checked click, Space and Enter consent, double-click workspace entry and the alternative workspace button. The getUserMedia spy recorded zero requests before permission.
- Node 26.15.0 repeated Android integration on the same build. Chromium at widths 320, 390 and 1366 passed workspace, shortcut and return checks on both runtimes, with no horizontal dialog overflow.
- Applied both patches in order to the supplied client export. All ten compatibility files matched, XML parsed, generated drawable files matched byte for byte. 25 JVM tests plus one Kotlin to Next.js smoke test passed. The JVM harness extracted the exact speech sanitizer and trigger-time methods without Android services. Four Robolectric tests, Android instrumentation, APK build, installed Room upgrade and real hardware remain unverified. The current independent Studio edits require reconciliation.
- No fresh live Gemini calls, credential checks, production benchmark or backup verification. Prior production reports are historical. Previously exposed Gemini and potentially privileged Supabase credentials remain unresolved. Keep signup enabled and billing unchanged.

## Historical release gates

1. Reconcile [Android handoff](android/AI_STUDIO_HANDOFF.md) and [theme](android/THEME_PROMPT.md) in Studio. Validate an in-place upgrade on a test device, permission denial, account switching, emergency stop, voice, camera, timer, Maps, YouTube and offline conflict recovery. Record APK hash. Review deletion retention.
2. Confirm exposed key classes, provider-side revocation and replacement with the owner before release. Never put secrets in the client. Recheck owner UUID against server-only JABZEN_CREATOR_USER_ID, production environment bindings, Vercel target, domains, last good deployment ID, database version, verified restorable encrypted backup and restore owner.
3. Superseded. The connected migration ledger confirms 0010. No production SQL is requested.
4. Obtain deployment approval for the exact reviewed commit separately. From a clean linked checkout stage the production build without alias promotion using vercel deploy --prod --skip-domain. Check health, unauthenticated denial and authorized canaries. Promote the verified URL only within approval. Recheck jabzen.com, authenticated owner and second user isolation, Hindi, English and Hinglish quality, first-token and completion timing, memory across chats, DNA, stream interruption and Android sync. Record results before acceptance. Never run destructive test suites against production.
5. On failure before promotion keep aliases unchanged. After promotion request authorization to restore the recorded safe deployment. Preserve sync receipts and DNA. Database recovery requires a separate reviewed decision. Never drop sync data as an application rollback. Phase 8 stays closed.
