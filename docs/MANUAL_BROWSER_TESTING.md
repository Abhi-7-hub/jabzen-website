# Manual Browser Verification Checklist (Phase 5 & 6 Accepted · Phase 7 Pending)

## Completed Manual Browser Acceptances

- **Phase 1, Phase 4 & Phase 5:** All 10 manual desktop & mobile browser acceptance checks confirmed complete by user.
- **Phase 6:** All 12 manual semantic memory, hybrid search, consent proposal, workspace isolation, and UI acceptance checks confirmed complete by user.

---

## Phase 7 Digital DNA, Intelligence Constitution & Evolution Checklist (Pending User Check)

Run these interactive checks in Chrome / Safari against **http://localhost:3000** after approving migration `0008_phase7_digital_dna.sql`:

1. **Silent Homepage Invariance (`/`)**
   - Open `http://localhost:3000`. Confirm zero navbars, headers, footers, DNA badges, or dashboard clutter appear — only the white background and centered black jabzen digital twin. radial core. Check logo scaling, visible focus, reduced motion and workspace return at 320, 390 and 1366 px.
2. **Workspace Feedback & Controlled Proposal Loop**
   - Double-click the core, sign in, open **Conversation**, and send a prompt.
   - Click **Helpful** on a completed reply -> confirm `"Feedback recorded"` notice pill appears cleanly; click again -> confirm deduplication notice (`"Feedback already recorded"`).
   - Click **Improve** on a reply and enter *"Too long, keep concise"* -> confirm `"improvement proposal queued"` appears without overwriting settings immediately.
3. **Intelligence (`DNA v1`) Panel, Personality Controls & Rollback**
   - Open **Intelligence**. Confirm Constitution `v1.0.0` · `Integrity Verified` shows.
   - Adjust **Response Length** or **Voice Persona (Contract)** -> confirm persistence across reload (`Cmd+R`).
   - In **Evolution Registry**, confirm the queued proposal shows Problem Observed, Supporting Evidence, Proposed Change, and Risks. Click **Approve & Apply**, verify active preference updates, then click **Rollback** and confirm restoration to previous preference state.
4. **Baseline vs DNA Evaluation & Honest Capability Registry**
   - Click **Run Baseline vs DNA Eval** -> confirm reproducible comparison (`Baseline ...% -> DNA ...%`) renders.
   - Scroll to **Live Capability Registry** -> confirm connected features show `available_with_auth` while unconnected integrations (Gmail, Instagram, WhatsApp, Sheets, Drive, Calendar) show `planned`.
   - Ask JABZEN in Conversation: *"Send an email to the client on Gmail right now"* -> confirm JABZEN honestly reports Gmail is not connected rather than claiming it sent the email.
5. **Multilingual Continuity & Responsive Mobile Check**
   - Test English, Hindi, and Hinglish turns, plus mobile viewport responsiveness (zero horizontal overflow) and `prefers-reduced-motion: reduce`.
