# Manual Browser Verification Checklist (Phase 1 & Phase 4 UI)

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
3. **Double-Click Workspace Transition**
   - Double-click the cosmic core.
   - Confirm the core smoothly scales/fades into the centered minimal workspace `<dialog>`.
4. **Return-to-Core & State Preservation**
   - Send a test message (or switch to `Portfolio (IGPL)` / `AI Memory`).
   - Click **Core** (top right) or press `Esc`.
   - Confirm you return smoothly to the silent galaxy homepage; double-click again and confirm your conversation messages and active state are preserved.
5. **Keyboard Accessibility**
   - Reload `/`, press `Tab` to focus the core button, and confirm a clear focus ring appears.
   - Press `Space` or `Enter` → triggers single-click voice consent.
   - Press `Shift + Enter` → opens the workspace modal.
   - Press `Esc` → closes modal and returns focus cleanly to the core button.
6. **Mobile Responsiveness & Double-Tap**
   - Open Chrome DevTools Device Toolbar (e.g., iPhone 14 / Pixel 7) or open on phone.
   - Confirm zero horizontal overflow, centered core, double-tap opens workspace, and buttons remain comfortably tappable (`>= 24x24px`).
7. **Reduced-Motion Support**
   - Enable `Reduce Motion` in macOS (`System Settings → Accessibility → Display → Reduce motion`) or Chrome DevTools Rendering (`Emulate CSS media feature prefers-reduced-motion: reduce`).
   - Confirm starfield drift and core particle orbital rotation pause calmly while all interactions continue to work.
