# TRAIN-01 — Explainable pre-move coach

The coach is an opt-in, read-only teaching aid, usable with the shared 2D/3D board in local or human-versus-bot play. No work is scheduled until the player requests a hint. It never moves a piece or modifies a difficulty preset.

## Progressive disclosure

1. Objective: checkmate, possible searched mate, check evasion, promotion, capture, check, castling, minor-piece development/centralization, or a general position comparison.
2. Piece and origin square.
3. Exact legal move (including promotion), same-depth mover-relative score, comparison with the next candidate where CP scores are comparable, verified immediate board facts, material and positional-heuristic deltas, and one searched legal opponent reply if available.
4. Up to three search-ranked moves, scores, immediate facts and available replies.

The player can hide the hints or cancel the worker. They do not reveal hints for an AI-controlled turn, a terminal session, a promotion dialog, a settings/import dialog, or while game analysis is running. Game analysis is disabled while coaching is in progress. The report is tied to session/revision and mode; stale worker messages, full position changes, undo and replacement cannot reveal an old hint. The player is never forced to follow it.

## Search and evidence

The coach uses the existing noise-free positional alpha-beta/iterative-deepening engine, bounded quiescence and draw-safe transposition table. It opts into full-window evaluation of **every** legal root at each iteration; cutoff bounds from normal root selection are not used as exact scores for alternatives. Only a fully completed iteration is published; if none completes, the coach reports unavailable rather than presenting a static/ordered fallback as verified. Tied scores are explicitly possible. Default limits are depth 3, 12,000 nodes, 1,200 ms soft search budget, quiescence cap 8, plus a 5-second worker watchdog. The ordinary bot and game-review paths do not enable full root ranking.

A reply is the best searched move at the immediate opponent node (when a normal depth of at least two is completed and the candidate does not end the game). It is legal, not a guarantee of what the opponent will play; a full principal variation is not yet available.

The worker receives the initial FEN, full legal move log and expected FEN, not a reduced board. Candidate/reply legality and score ordering are checked at the worker boundary. Facts are recomputed from canonical make/undo and current evaluator rather than generated prose. Material and positional deltas describe the immediate move and do not establish a forced gain, causal explanation of the minimax score or long-term optimality. The positional delta excludes material. Centipawn scores are from the side to move; mate scores are displayed separately in half-moves. The graph experiments are not used.

## Verification

Run from `chessgame/`:

```sh
npm ci --include=optional
npm run lint
npm test
npm run build
CHESS_BROWSER_EXECUTABLE=/usr/bin/chromium python scripts/coach_smoke.py
```

Domain regression checks full-window values against same-depth forced-root comparisons, legal reply availability, exact FEN/hash/repetition restoration, incomplete iteration rejection, mate, en passant, promotion, both colors, check evasion, terminal positions, malformed/illegal worker data and recomputation of facts. The optional browser smoke covers requesting/hiding hints, progressive disclosure, 390px viewport, invalidation after playing, localization, 2D/3D panel continuity and terminal state. Physical device performance, independent real-game coaching-quality calibration, deeper verified tactical explanations and full PV remain future work; this is not a strength/rating claim.

## Acceptance (2026-12-30)

Node 24.24.0: clean npm install, ESLint, 135/135 Vitest tests (31 files), production static export, both npm audits (zero reported advisories), and Chromium 158 headless smoke at 390×844 passed. Chromium was provisioned outside the repository for this run; no new app dependency. These are host/browser checks, not GPU or physical-phone measurements.
