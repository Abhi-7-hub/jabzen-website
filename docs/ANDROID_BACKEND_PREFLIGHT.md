# Android backend compatibility checkpoint

Local branch only, based on Phase 7 candidate ef2ff0f. The installed Android client's contract is outstanding. This describes existing server routes with an optional native authentication path, without claiming app compatibility.

- GET /api/workspaces with a Supabase user access token as Authorization Bearer returns the caller's workspaces. Use a workspace ID from that list.
- POST /api/ai/chat/stream with the same authorization and application/json accepts the existing StreamChatSchema. For example, replace the workspace placeholder below.
  ```json
  {"workspaceId":"<workspace UUID>","message":"Namaste","language":"auto","clientRequestId":"demo-unique-01"}
  ```
  Keep the same clientRequestId for transport retries only. Use conversationId from meta for later turns. Decode UTF-8 SSE frames, append delta.text, handle memory_event separately, and handle both done and error. Treat an unexpected EOF as interruption.
- No Authorization header retains the web cookie path. Invalid explicit credentials must never fall back to cookies. Workspace listing, consent GET and POST, and chat streaming opt in. Do not ship a service-role key, provider key or fixed creator UUID in a mobile app.
- Local verify:phase5 uses synthetic users to check workspace listing, cookie/header precedence, malformed credentials, cross-user denial and streaming. Run on an isolated stack only. The local provider fixture does not measure real Gemini quality.
- Before adapting routes compare the installed client's method, host, path, auth, DTOs and stream framing. Check its actual 404 response without secrets. Do not infer an alias from the status code alone.

## Release gates

Production probes on 2026-12-12 returned 401 for both unauthenticated chat POSTs and 200 for all five homepage and health GETs. Homepage first byte ranged from 1.76 to 1.92 seconds in this sample, above the 1.5 second goal. Credential revocation remains unverified. Public signup remains enabled by owner instruction. Phase 7 production acceptance, signed-in Gemini and device verification remain open. This branch requires separate deployment approval.

## Revised client preflight (local only)

- The existing streaming POST accepts X-Idempotency-Key or client_message_id. The existing database claim stores one turn key per user and workspace. Until the DTOs establish their relationship, supplied identifiers must agree with each other and clientRequestId. Use 4–80 ASCII letters, digits, underscores or hyphens. Native keys cannot accompany explicit assistant regeneration. SSE meta echoes the resolved native key. A completed replay reuses the original assistant ID. HTTP 409 IDEMPOTENCY_CONFLICT indicates inconsistent identifiers. TURN_CONFLICT indicates an existing unfinished or changed turn. Refresh before retrying, retaining the original key and payload.
- POST /api/consents accepts workspaceId, consentScope notification_cloud_sharing and boolean granted. GET /api/consents?workspaceId=... includes notificationCloudSharing. It defaults to false and ignores global grants. No notification contents are collected.
- DeviceAction validates four discriminator names only. No model-generated action is dispatched. reconcileRevision is a pure policy for stale writes and terminal tombstones. Its result must be applied atomically with a persistent replay record after authorization. It is not a sync endpoint. Confirm revision origin, deletion retention, conflict DTO, routing and action arguments against the export before connecting storage. Any migration or deployment needs separate approval.
