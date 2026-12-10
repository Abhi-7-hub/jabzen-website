# JABZEN AI — Platform Safety, Capability Honesty & Governance

## 1. Capability Registry ([src/lib/capabilities/registry.ts](file:///Users/abhishekpratapsingh/Documents/Codex/2026-06-09/hii/outputs/jabzen/src/lib/capabilities/registry.ts))

Every JABZEN capability tracks deterministic status (`available`, `available_with_auth`, `not_configured`, `degraded`, `temporarily_unavailable`, `planned`, `unsupported`), risk tier, permissions, and verification rules. Unconnected external services (Gmail, Calendar, Sheets, Drive, WhatsApp Business, Instagram, Facebook, LinkedIn, Phone) report status `planned` cleanly inside conversational prompts so JABZEN never simulates or claims unauthorized external work.

## 2. Future Digital Life Integration Governance (Phase 13–14)

- **Mandatory Controls:** Official APIs only, OAuth with least-privilege scopes (read-only first), encrypted/revocable tokens, idempotency keys, duplicate-send prevention, rate limiting, human approval gates before consequential writes/sends, and full audit trails.
- **Explicitly Forbidden Forever:** Unauthorized scraping, fake engagement, spam messaging, mass follow/unfollow, CAPTCHA bypass, credential harvesting, or platform policy circumvention.
- **Honest Limitation:** Official APIs and policy compliance sharply reduce operational risk, though third-party platform suspension risk can never be guaranteed to zero; unsupported actions are refused transparently rather than bypassed.
