# Avalanche Route

An interactive HTML5 Canvas alpine survival game where you carve down a snowy mountain, read terrain hazards, and pick the safest route to avoid avalanches.

## Features
- **Main Menu & Instructions:** Glassmorphic start menu with level selection, **How to Play** overlay, and a persistent **Sound: On / Off** toggle.
- **Playable Levels:**
  - **Level 1 — Blue Ridge (Easy):** No-time-pressure training layout with hover explanations and 3 route choices.
  - **Level 2 — Glacier Pass (Medium):** Stormier atmosphere, 4 shuffled route choices, live decision timer (`6.0s`), moving blockers, and active avalanche danger.
  - **Level 3 — Summit Drop (Hard):** High-speed blizzard run with a `4.5s` decision timer and intense blocker spawns.
- **Terrain & Safe Route Selection:** Five distinct scrolling terrain types (`Safe Terrain`, `Protected Route`, `Snow-Covered Path`, `Rocky Area`, `Dangerous Slope`) with 3-bar exposure meters, dynamic `% EXP` ratings, and click/tap/`1`–`4` selection.
- **Avalanche Danger System:** Live danger gauge (`0–100%`), pulsing hazard warnings, animated avalanche snow-slides in danger zones, and terrain-based tremor effects.
- **Moving Blockers & Collisions:** Rolling snowballs, jagged ice boulders, and exposed granite rocks you can steer around or jump over.
- **HUD, Win/Lose & Restart:** Live display of level, score, timer, route safety pill, danger %, and progress, plus Victory and Run Over screens with Next Level, Restart, and Main Menu controls.
- **Smooth Animations & Sound Effects:** Web Audio API synthesized SFX, animated scarf, snow spray bursts, two-layer glowing snowfall, and lift/scale route card feedback.
- **Desktop & Mobile Support:** Responsive 16:9 layout with keyboard, mouse, and on-screen touch controls (`◀`, `Jump`, `▶`).

## Controls
- **Move:** `←` / `→` or `A` / `D` (or touch buttons on mobile)
- **Jump:** `Space`, `W`, or `↑` (or `Jump` button on mobile)
- **Select Route:** Click / Tap a route card or press `1`–`4`
- **Pause:** `P` or `Esc`

## How to Run
Open `index.html` directly in any modern web browser.
