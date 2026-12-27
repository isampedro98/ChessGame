# ADR 0002 — In-house chess search in a Web Worker
Status: accepted on develop

## Context
The earlier training bot scored only the immediate move. Search can be expensive, especially with the domain's clone-based legal move generator, and must not block rendering or trust stale worker replies.

## Decision
Implement iterative-deepening negamax (minimax's zero-sum form) with alpha-beta pruning, capture/promotion ordering, mate-distance scores and terminal draw handling. Evaluate material and positional features in centipawns; use explicitly relative difficulty presets. Every simulation uses the existing legal move generator and make/undo, including on budget exhaustion. Depth, elapsed time and node budgets are bounded; only a fully completed iteration replaces the prior choice. A legal ordered fallback exists when no iteration completes.

Run the search in a dedicated Web Worker. Send the initial FEN and coordinate move intents, rather than a single current FEN, to retain repetition history. Validate returned intents against the active position. Terminate obsolete workers on undo, new game, import, level change and bot toggle; a watchdog falls back to the prior lightweight heuristic if the worker fails. Settings use the existing local storage adapter.

## Levels (relative, not Elo)
| Level | Max depth (plies) | Time budget (ms) | Node budget | Evaluation |
| --- | ---: | ---: | ---: | --- |
| Novice | 1 | 100 | 200 | Material + noise |
| Beginner | 1 | 180 | 350 | Positional + noise |
| Intermediate | 2 | 350 | 1800 | Positional |
| Advanced | 3 | 800 | 5000 | Positional |
| Expert | 4 | 1800 | 16000 | Positional |

Time checks are cooperative, so the current domain operation may slightly overrun a deadline. Worker startup/replay is outside the search clock; a watchdog covers it. The remaining heuristic coaching is distinct from the search evaluation.

## Validation and calibration
Unit tests cover mate, a poisoned capture, legal moves, budget aborts, reproducible settings, and full history reconstruction. The calibration runner uses fixed seeds, swaps levels between colors, uses deterministic node budgets and reports unfinished games separately.

Full opt-in matrix (from chessgame/):
```sh
CHESS_CALIBRATE=1 npx vitest run src/domain/chess-ai/__tests__/calibration.test.ts
```
PowerShell: set `$env:CHESS_CALIBRATE="1"` before the same Vitest command.

A local short smoke matrix (8 games, 12 plies, 400 nodes per move) completed legally: one engine draw, seven unfinished. This verifies integration, not comparative strength or Elo. A broader completed-game sample and confidence intervals are required before strength claims. Browser interaction/worker latency should be validated independently of CI build.

## Consequences
No backend or external engine is needed. Search remains independent of React, browser APIs, and rendering. Quiescence search and a search-local, draw-context-safe transposition table are implemented; see [engine algorithms](../ENGINE-ALGORITHMS.md) for semantics, limitations and regression measurements. Move-generation hot-path optimization is implemented and measured in [engine performance](../ENGINE-PERFORMANCE.md); cloned-board legality and canonical validation remain in place.
