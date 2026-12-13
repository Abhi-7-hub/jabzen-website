# Google AI Studio · JABZEN Android client patch

Apply jabzen-android-v1.patch to a clean copy of the Android export. The source ZIP SHA-256 is 0775c19c4315ce10348ccd88aff51dde4e085bff2eb83ac22920a58e09c3d943. Preserve unrelated Android changes. If the tree has diverged, inspect mismatches individually and avoid overwriting newer work.

From the Android root, run the following with the patch beside the project.

```sh
git apply --check ../jabzen-android-v1.patch
git apply ../jabzen-android-v1.patch
git diff --check
```

The overlay ZIP contains the same ten Kotlin files at their app/src paths. Use either the patch or the overlay, once. Do not import server configuration, SQL, signing material or API secrets into the Android project.

## Approved visual update

After the compatibility changes, follow [the standalone theme prompt](THEME_PROMPT.md) or apply `jabzen-monochrome.patch` once. Check the patch against the current client first. Preserve independently edited files and resolve overlapping UI changes manually.

## Scope

1. Preserve Accept negotiation and bearer security. Use HTTPS jabzen.com, except explicit test loopback. Reject redirects. Never send old bearer credentials during login or refresh. Bind the local queue to a verified UID. A second account must use a separate cache. Do not discard pending data to switch accounts.
2. Require complete SSE with final_response and matching deltas. Keep interrupted messages queued with their original client_message_id. Use returned assistant IDs for feedback. Unknown action types cannot fall back to LAUNCH_APP. Preserve the on-device approval dialog.
3. GET /api/v1/session verifies the owner and workspace before sync. Send independent decisions to POST /api/consents. Cloud grants require successful acknowledgment. If a revoke fails, pause locally and show a retry banner. Retry revocation when online. Never derive cloud notification permission from notification access or memory consent.
4. Room v2 adds nullable revision and deleted with default false. Preserve v1 data and remove destructive fallback. Never apply the upgrade on the user's phone without approval. Queue deletes and hide pending tombstones. Preserve failed writes, reconcile stale versions against a full pull, and never overwrite unsent DNA. Full pulls avoid the old shared device-clock watermark. Plan separate server cursors before scaling.

## Validation for the Android owner

- Use the project's Android SDK and Gradle versions. Run the full debug unit suite, lint and assembleDebug. Run AndroidBackendSmoke only with a disposable local backend and synthetic ANDROID_TEST_EMAIL, ANDROID_TEST_PASSWORD and JABZEN_TEST_BASE_URL set to the loopback server. It skips when that URL is absent.
- On an isolated emulator, upgrade a seeded v1 cache with a pending item. Verify no data loss, no second-account upload, no stale feedback IDs, refresh after a 401, offline create/edit/delete, failed pulls, two-device 409, reconnect after interrupted SSE, consent disable/retry and notification redaction. Check camera, timer seconds, Maps destination and YouTube search with both approval and denial.
- Report tool versions, failures and exact test counts. Do not publish an APK or deploy the backend. The production 404 remains expected until an approved deployment serves the v1 endpoints.
