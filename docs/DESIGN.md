# JABZEN visual identity · approved 13 December 2026

Web and Android share one centered black radial symbol on white. The lowercase **jabzen** wordmark and **digital twin.** tagline are vector paths. Preserve the asymmetric outline, proportions, spacing and punctuation. Do not retype the lettering or add a second title on the silent landing screen.

| Use | Web source in public/brand | Android drawable |
|---|---|---|
| Full interactive core | jabzen-ai-logo.svg | jabzen_twin |
| Compact mark | favicon.svg | jabzen_small |
| Launcher | favicon.svg | ic_launcher_foreground over white |
| Workspace header | wordmark.svg with compact icon | lowercase jabzen |

Use 75 rays for the full mark and 26 for the compact j. Android switches to compact below 160 dp. Maintain launcher safe insets and test circular and rounded masks. Keep surfaces white to #ECECEC, primary text #111 or darker, secondary text #404040 and muted text #636363. Reserve restrained green and red for semantic status, always with an accessible label. Target 4.5:1 for normal text and 3:1 for controls.

The default website shows only the interactive core. Preserve consent before voice, keyboard and touch equivalents, return without losing conversation, and authentic pipeline states. Preserve Android's existing tap, permission, emergency stop and accessibility behavior. Reduce motion when requested and keep the idle mark still. Keep navigation and shortcuts inside the workspace.

Run npm run test:corrective for cross-platform path parity. Review light surfaces under system dark mode, large fonts, reduced motion and narrow screens. Check send, active mic, errors, offline and history. Use the [Android implementation prompt](android/THEME_PROMPT.md) for the current client.
