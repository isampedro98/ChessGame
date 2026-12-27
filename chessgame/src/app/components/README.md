# Chess workspace components

`page.tsx` composes a shared session with two board views and a responsive sidebar; engine rules remain in the domain. Style tokens and reusable `cg-*` controls live in `app/globals.css`.

- `BoardGrid`: default 2D board, original vector pieces, three board palettes, click/touch, pointer drag-and-drop and keyboard, visual flip, last move, legal/capture/check cues. Only dispatches coordinates to the session.
- `ChessPieceIcon`: six original SVG silhouettes, three selectable styles in both team colors, shared by the board, promotion dialog and brand. No font or external asset dependency.
- `ChessScene`: lazily loaded existing Three.js model, camera and pointer interaction, render invalidation and lifecycle cleanup.
- `SceneFallback`: recovery action when the WebGL view cannot initialize.
- `GameStatusPanel`: game state and move-limit setting.
- `GameResultPanel`: one localized presentation of the recorded result, inline in 2D and over the lower edge of the 3D canvas. Rematch, new game, keep viewing and reopening use the existing session actions.
- `WorkspaceTabs`: accessible keyboard-operable Game, Moves, Stats and Guide navigation.
- `InfoPanel`: human side selection (before enabling training), bot difficulty, training feedback, import/export.
- `AppearanceSettings`: board/piece palette, animation and sound preferences. Sound is optional and defaults to off.
- `GameDialog`: native modal for FEN/JSON import and promotion; Escape closes/cancels.
- `HistoryPanel`, `StatsPanel`, `RulesPanel`: real SAN history, local statistics and rules guidance.
- `LanguageSwitcher`: EN/ES selection.

## Verification
Run npm lint, tests and a static export. Test board selection and moves both before and after flip, keyboard navigation, FEN import and all promotion choices, undo, worker response, and view switches keeping the position. Use desktop and mobile viewport checks. 3D visual quality depends on the user's GPU; do not confuse headless software rasterizer performance with device FPS.

The 2D view uses original scalable SVG silhouettes. Preferences are isolated from game state: `chess.boardTheme` (existing palette) and `chess.uiPreferences` (schema version 1). Motion is visual only; all moves remain canonical and no animation blocks the next turn. Sound uses short filtered noise feedback, starts after a user gesture and has no music or external asset requests.

## Optional browser regression
From `chessgame/`, build without the GitHub Pages base path (`GITHUB_REPOSITORY` unset), then install Playwright in a separate Python test environment:

```sh
npm run build
python -m venv /tmp/chessgame-browser-venv
# Activate the environment as appropriate for your shell.
python -m pip install playwright==1.62.0
python -m playwright install chromium
python scripts/ui_smoke.py
python scripts/result_smoke.py
python scripts/scene_smoke.py
```

Set `CHESS_BROWSER_EXECUTABLE` to an existing Chromium executable if necessary. The smoke script exercises real desktop pointer events, emulated mobile touch, legal/illegal/cancelled drops, settings and persistence, promotions, castling, en passant, undo, keyboard, bot sides and rematch. It is separate from the default Node CI; cross-browser/physical device coverage remains open.

The result smoke additionally tests legal mate and imported stalemate, overlay layout at desktop and narrow viewports, view switching, dismissal/reopening, rematch, new game, localization, keyboard focus and one statistics entry per completed session. It uses software WebGL when necessary; GFX-04 still requires real hardware.

The 3D smoke tests real projected canvas clicks, captures, undo, all camera modes, FEN replacement, castling, promotion at a narrow viewport and the same session in 2D. The pure raycast tests cover all 64 squares at two aspect ratios, both fixed cameras and both turns. See [physical-device checklist](../../../../docs/3D-VALIDATION.md).
