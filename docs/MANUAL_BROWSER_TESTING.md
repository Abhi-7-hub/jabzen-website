# Manual Browser Verification Checklist (Phase 5 Accepted + Phase 6 Checklist)

## Phase 1, Phase 4 & Phase 5 Manual Acceptance (Completed by User)

All 10 manual browser acceptance tests for the cosmic homepage, Living Core interactions, voice consent, streaming SSE responses, Stop/Interrupted recovery, Retry, conversation history persistence, workspace separation, and mobile/reduced-motion layout were confirmed complete by the user.

---

## Phase 6 Semantic Memory Manual Acceptance Checklist (Desktop & Mobile)

Run these interactive checks in Chrome / Safari against **http://localhost:3000** once migration `0007_phase6_semantic_memory.sql` is approved and applied:

1. **Silent Homepage Regression (`/`)**
   - Open `http://localhost:3000`.
   - Confirm only the cosmic starfield and centered luminous core appear — zero extra navbars, text, badges, or memory controls on the homepage.
2. **Account & Embedding Status**
   - Double-click the core, open **Account & Security**, verify authentication (`nppfnoymlbnrfgprfehe`), then open **AI Memory**.
   - Confirm header displays live embedding status (`gemini (gemini-embedding-001)` or `Lexical fallback`).
3. **Manual Memory Create, Edit, Category Filter & Provenance**
   - Create a `communication` preference (e.g., *"Short natural captions without generic AI phrases"*) with Importance `P5`.
   - Confirm badge shows `indexed` (when Gemini quota available) or honest fallback status.
   - Edit the memory title/content inline -> verify updated provenance (`updated`, source, visibility, retention) saves cleanly.
4. **Semantic Search with Differently Worded Queries**
   - In **AI Memory** search, enter *"social media post tone guidelines"* (different wording from caption text).
   - Confirm matching semantic result returns with `% match` indicator and `Active search mode: hybrid`.
5. **Cross-Conversation Recall & Explicit "Remember" / "Forget"**
   - In **Conversation**, say: *"Remember that all IGPL matchday creatives require two-step franchise signoff."*
   - Confirm subtle notice pill confirms DB storage (`Saved to memory...`), open **+ New** conversation, and ask: *"What is our approval workflow before matchday creative publishing?"* -> confirm JABZEN recalls the two-step signoff.
   - Say: *"Forget my rule about short natural captions"* -> confirm deletion notice AND confirm JABZEN notes that original conversation history remains intact. Re-run search to verify deleted memory no longer appears.
6. **Consent-Gated Memory Proposals & Sensitive Credential Protection**
   - Share a steady pattern in chat (e.g., *"I usually prefer Monday morning team briefings"*). Confirm a non-intrusive **Suggested Memory** banner appears above the composer and queues under **AI Memory** (`Approve` / `Reject`).
   - Test saving a fake secret (`"My password is test123"`): verify it is rejected cleanly (`400`) and never saved.
   - Test toggling `Suggestions: On/Paused` consent button in **AI Memory**.
7. **Workspace Isolation, Export & Mobile Layout**
   - Verify Personal workspace memories do not bleed into Professional (`IGPL`) workspace answers or search results.
   - Test **Export JSON**, Chrome DevTools mobile viewport (`iPhone 14` / `Pixel 7`), zero horizontal overflow, and `prefers-reduced-motion: reduce`.
