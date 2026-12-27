# 3D verification — GFX-04

## Automated evidence
- Node 24: lint, 105 passing tests and static export verified.
- Actual Three.js raycasts: 512 square/camera/turn/aspect combinations; canonical piece picking while animated, decorative ring overlap and off-board rejection.
- Chromium + SwiftShader software WebGL: actual canvas clicks, white/black turn camera orientation, legal movement/capture, undo, free orbit to fixed studio camera, FEN replacement, castling, promotion at a 390 px viewport, and continuity when returning to 2D.
- Separate result smoke verifies the overlay, session locking, reopening, locale and idempotent statistics.
- No FPS, GPU memory, GPU compatibility or physical-display quality claims are supported by these checks.

Run from `chessgame/` (after installing Python Playwright in a separate test environment):
```sh
npm ci --include=optional
npm run lint
npm test
npm run build
python -m playwright install chromium
python scripts/scene_smoke.py
python scripts/result_smoke.py
```

Set `CHESS_BROWSER_EXECUTABLE` if Chromium is installed separately. The software smoke uses SwiftShader explicitly. It is not a benchmark.

## Physical-device acceptance — owner-reported, 2026-12-27

The project owner reported successful play in 3D on their physical mobile phone. Combined with the automated regression, this is accepted as sufficient to close GFX-04 at the milestone scope. Device model, browser, GPU, duration, FPS and the individual checklist results were not provided; no claim is made that every checklist item was independently performed or that hardware acceleration was independently confirmed.

## Expanded physical-device checklist (PERF-01/PERF-04/PERF-05)

Record date, commit/version, browser/version, operating system, GPU, screen resolution, device pixel ratio, and hardware acceleration status. Use local static export or the deployed version that includes this commit.

| Test | Expected outcome | Status |
|---|---|---|
| Start in 2D; switch to 3D | Full board visible, all six types readable, no missing textures or rendering error | Pending |
| Play e2–e4, d7–d5, e4xd5 in 3D | Correct selection, legal destinations, capture, turn and history | Pending |
| Switch Player / Studio / Free | Fixed cameras fit both sides; free orbit, pan, zoom work; dragging never moves a piece | Pending |
| Undo and switch 2D ↔ 3D repeatedly | Same position, no extra moves or duplicate results; no WebGL error | Pending |
| Import castling/promotion fixtures below | Both castle pieces move correctly; promotion chooser and selected model work | Pending |
| Resize desktop and rotate phone/tablet | No horizontal overflow, board fits, actions accessible and touch picks accurate | Pending |
| Inspect lighting/materials/shadows from both sides | White and dark pieces distinguishable, no distracting artifacts/shadow clipping, square colors readable | Pending |
| Enable system reduced motion | New/imported positions snap; ordinary movement does not tween with reduced motion enabled | Pending |
| Checkmate and keep viewing | Result overlay readable, dismiss/reopen works, finished board remains locked | Pending |

FEN fixtures:
- Castling: `r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1` → e1–g1.
- Promotion: `7k/P7/8/8/8/8/8/7K w - - 0 1` → a7–a8, choose queen.
- Mate: `7k/8/5KQ1/8/8/8/8/8 w - - 0 1` → g6–g7.

For each failure, record steps, expected/actual, browser error and screenshot where relevant. GFX-04 is accepted based on the owner’s phone trial and automated regression. The detailed matrix, performance baselines, context-loss recovery and memory profiling remain PERF-01/PERF-04/PERF-05.
