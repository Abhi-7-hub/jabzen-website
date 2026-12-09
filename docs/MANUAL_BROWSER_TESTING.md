# Manual Browser Verification Checklist (Phase 1, Phase 4 & Phase 5)

Because automated headless browser tools (`chrome_devtools` MCP) are not connected in this session, run the following manual verification in Chrome / Safari on desktop and mobile against **http://localhost:3000** (or **https://jabzen.com** for the static preview):

1. **Galaxy Homepage Minimalism (`/`)**
   - Open `http://localhost:3000`.
   - Confirm only the deep-space starfield and centered luminous cosmic core are visible.
   - Confirm zero navbars, sidebars, headers, footers, cards, chat inputs, or welcome text appear.
2. **Single-Click Voice Consent**
   - Click the core **once** (wait ~300ms).
   - Confirm the `"Enable Voice Interaction?"` `<dialog>` opens centered over a dimmed backdrop.
   - Confirm microphone indicator in your browser tab does **not** activate until you click **Allow Voice**.
   - Click outside the dialog or press `Esc` to confirm light-dismiss works cleanly.
3. **Double-Click Workspace Transition & Keyboard Accessibility**
   - Double-click the cosmic core (or focus with `Tab` and press `Shift + Enter`).
   - Confirm the core smoothly scales/fades into the centered minimal workspace `<dialog>`.
4. **Real-Time Streaming, Markdown, Stop & Retry (Phase 5)**
   - Sign in under **Account & Security** (`Env: Configured · Schema: Ready`).
   - Send a prompt requiring Markdown/code formatting (e.g., ask for a numbered checklist + a TypeScript snippet).
   - Confirm progressive token streaming as chunks arrive, cosmic core transitions (`thinking` -> `speaking` -> `completed`), and code blocks offer working **Copy** buttons.
   - Start a longer generation and click the **Stop** button mid-stream -> verify partial text persists with an `Interrupted` badge, survives page reload, and **Retry** regenerates cleanly without duplicating your user message.
5. **Conversation Persistence, Search, Rename, Delete & Workspace Isolation (Phase 5)**
   - Refresh the browser (`Cmd+R`) and re-open the workspace -> confirm the active conversation and messages restore cleanly from PostgreSQL.
   - Click **History**, search by title, **Rename** a conversation, click **+ New**, and **Delete** a test conversation.
   - Add a private memory in `Personal` scope, switch to `Professional` scope, and confirm `Personal` memories and conversations stay strictly separated.
6. **Remaining Security & Mobile / Reduced-Motion Checks**
   - Review Supabase Dashboard → Authentication for the `auth_leaked_password_protection` Advisor notice (only enable if included under Free Tier; do not activate paid billing).
   - Test Chrome DevTools mobile viewport (`iPhone 14` / `Pixel 7`) double-tap + zero horizontal overflow, and `prefers-reduced-motion: reduce`.
