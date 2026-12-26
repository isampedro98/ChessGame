# Chess workspace components

`page.tsx` composes a shared session with two board views and a responsive sidebar; engine rules remain in the domain. Style tokens and reusable `cg-*` controls live in `app/globals.css`.

- `BoardGrid`: default 2D board, piece glyphs, click/touch and keyboard, visual flip, last move, legal/capture/check cues. Only dispatches coordinates to the session.
- `ChessScene`: lazily loaded existing Three.js model, camera and pointer interaction, render invalidation and lifecycle cleanup.
- `SceneFallback`: recovery action when the WebGL view cannot initialize.
- `GameStatusPanel`: game state and move-limit setting.
- `WorkspaceTabs`: accessible keyboard-operable Game, Moves, Stats and Guide navigation.
- `InfoPanel`: bot configuration, training feedback, import/export.
- `GameDialog`: native modal for FEN/JSON import and promotion; Escape closes/cancels.
- `HistoryPanel`, `StatsPanel`, `RulesPanel`: real SAN history, local statistics and rules guidance.
- `LanguageSwitcher`: EN/ES selection.

## Verification
Run npm lint, tests and a static export. Test board selection and moves both before and after flip, keyboard navigation, FEN import and all promotion choices, undo, worker response, and view switches keeping the position. Use desktop and mobile viewport checks. 3D visual quality depends on the user's GPU; do not confuse headless software rasterizer performance with device FPS.

The 2D view uses recognizable Unicode piece glyphs in a system symbol-font stack; a dedicated piece asset pack, 2D drag, historical evaluation chart and richer 3D materials/lighting remain separate work.
