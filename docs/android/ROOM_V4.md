# Phase 7 Android acceptance — pending

Base backend 44c0325. Apply [room-v4.patch](room-v4.patch) at the root of the unmodified Studio source export with SHA-256 `b82930292a64ed02e5c033fe548f1a94c25a684e1996ceb755a3a77b609fabf3`. The original APK and Studio's 44 tests predate this patch.

```sh
git apply --check room-v4.patch && git apply room-v4.patch
sh gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug
```

Use the existing Android build environment. Return the new test results and APK with its certificate fingerprint. Never share signing keys. Keep the same application ID and signer for in-place upgrade testing. Do not uninstall or clear data. Keep debug signing off the production domain.

## Release checks

- Before any production change obtain separate deployment approval. For verified links confirm the trusted distribution signer for `com.aistudio.jabzenai.kvxqrm`, set JABZEN_ANDROID_APPLICATION_ID and JABZEN_ANDROID_CERT_SHA256 in the appropriate environment and allow the exact Supabase redirect `https://jabzen.com/android/auth/callback`. Verify HTTPS 200 JSON without redirects at /.well-known/assetlinks.json and /api/v1/auth/config. Never publish a privileged key. The config endpoint accepts a Supabase publishable key or legacy anon JWT. Verify the health commit.
- On a test device upgrade with pending offline records. Legacy device-wide grants start disabled. Confirm consent separately for the intended account and workspace. Check pending revocations against server records before resuming sharing. Legacy unscoped revocations remain stored but are never automatically replayed. Revoke again in the intended account and workspace because those flags do not identify an owner.
- Test both existing Google and magic-link accounts. Compare each user ID and workspace with the website. Reject expired, ambiguous and replayed callbacks. Force a refresh in a non-personal workspace. Disconnect during session verification and confirm no uploads.
- Reconnect with memory disabled. Pending edits must stay local, pending deletes must propagate. Enable explicitly, retry, check one copy on web. Switch workspace and account while offline and during sync. Verify consent isolation, task and conversation identity, no foreign uploads and no resurrection after deletion.
- Check DNA edits across workspaces of one account, pending drafts across two accounts, stale edits returning 409 and explicit conflict resolution. Verify notification revocation offline and after reconnect. Complete [device checks](../PHASE7_ACCEPTANCE.md) with non-sensitive test data.
- Resolve prior credential exposure, verify live provider response and deployed revision before acceptance. No production migration required for this patch.
