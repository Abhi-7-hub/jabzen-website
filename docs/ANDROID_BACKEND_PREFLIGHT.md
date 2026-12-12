# Android backend compatibility checkpoint

Local branch only, based on Phase 7 candidate ef2ff0f. The installed Android client's contract is outstanding. This describes existing server routes with an optional native authentication path, without claiming app compatibility.

- GET /api/workspaces with a Supabase user access token as Authorization Bearer returns the caller's workspaces. Use a workspace ID from that list.
- POST /api/ai/chat/stream with the same authorization and application/json accepts the existing StreamChatSchema. For example, replace the workspace placeholder below.
  ```json
  {"workspaceId":"<workspace UUID>","message":"Namaste","language":"auto","clientRequestId":"demo-unique-01"}
  ```
  Keep the same clientRequestId for transport retries only. Use conversationId from meta for later turns. Decode UTF-8 SSE frames, append delta.text, handle memory_event separately, and handle both done and error. Treat an unexpected EOF as interruption.
- No Authorization header retains the web cookie path. Invalid explicit credentials must never fall back to cookies. Only workspace listing and chat streaming opt in. Do not ship a service-role key, provider key or fixed creator UUID in a mobile app.
- Local verify:phase5 uses synthetic users to check workspace listing, cookie/header precedence, malformed credentials, cross-user denial and streaming. Run on an isolated stack only. The local provider fixture does not measure real Gemini quality.
- Before adapting routes compare the installed client's method, host, path, auth, DTOs and stream framing. Check its actual 404 response without secrets. Do not infer an alias from the status code alone.

## Release gates

Production probes on 2026-12-12 returned 401 for both unauthenticated chat POSTs and 200 for all five homepage and health GETs. Homepage first byte ranged from 1.76 to 1.92 seconds in this sample, above the 1.5 second goal. Credential revocation remains unverified. Public signup remains enabled by owner instruction. Phase 7 production acceptance, signed-in Gemini and device verification remain open. This branch requires separate deployment approval.
