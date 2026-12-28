# AI-03 — engine hot-path optimization (2026-12-27)

## Method
Baseline is commit [feb9ea6](https://github.com/isampedro98/ChessGame/commit/feb9ea6298f4a788e1061773791f210acdf2a08d), Node 24.24.0. Run from `chessgame/`:

```bash
CHESS_BENCH=1 npm exec -- vitest run src/domain/chess-ai/__tests__/performance.test.ts --silent=false
CHESS_BENCH=1 CHESS_PROFILE=/tmp/chess.cpuprofile npm exec -- vitest run src/domain/chess-ai/__tests__/performance.test.ts --silent=false
```

One warm-up + five measured repeats per FEN, reporting median wall time. Expert search with maxDepth 4, 16,000-node cap, deterministic noise and fixed clock (`now: () => 0`), so work is independent of host time limits. Perft counts at depths 3/2/3/2 respectively. Run profiling separately from timing. CPU profile via Node inspector in the test worker (one warm-up + one repeat per FEN); self-time samples are approximate, not inclusive function time. The baseline can be reproduced by copying the benchmark test to a checkout of feb9ea6, without modifying engine code.

## Profile-guided changes

Baseline self-time sampled 5,993 ms in total: Board.getPiece 12.0%, Board.placePiece 10.5%, Game.isSquareAttacked 8.8%, Game.generateMovesFor 6.4%, Board clone mapping (anonymous Board.ts) 4.8%, GC 4.1%. Board lookup/placement and attack generation were the first targets, not evaluation weights or deeper search.

- Numeric square keys (row × 8 + column) instead of allocating string keys on each map lookup. Keep the map's prior iteration order and clone isolation.
- Geometric target-centric attacks: reverse pawn/knight offsets and eight rays until the first occupied square. Adjacent kings, pinned attackers, pawn attacks on empty castling transit squares and ray blockers remain valid. Avoid generating every opponent pseudo-move.
- Separate pseudo-legal candidates from king-safety filtering. Terminal detection stops after the first legal move; execution checks the descriptor against canonical candidates before simulating only the matching candidate. No untrusted special-move metadata is executed.
- Use a precomputed king square on the cloned board for own-king safety; preserve cloned-board simulation and canonical make/undo. Use shared direct square lookup for FEN placement and exact repetition identity instead of serializing and splitting an entire FEN.
- No bitboards, dependencies, evaluation changes, search pruning changes, adjusted preset budgets or version bump.

The post-change profile sampled 2,481 ms for the identical instrumented workload (versus 5,993 ms baseline). Board.placePiece (239.9 ms) and isSquareAttacked (206.7 ms) remain the largest named self-time buckets, but their absolute sampled time dropped from 626.7 and 527.6 ms respectively. Cloning and allocation/GC remain candidates for future measurement; the profiler is not the timing benchmark.

## Fixed-work results

Milliseconds, median of five runs. Higher speedup is better.

| Position | Perft leaves | Search nodes | Perft before → after | Search before → after |
|---|---:|---:|---:|---:|
| initial | 8902 | 3225 | 462.0 → 184.8 (2.50×) | 808.7 → 396.1 (2.04×) |
| kiwipete | 2039 | 101 | 202.1 → 57.5 (3.51×) | 28.4 → 11.8 (2.40×) |
| rook-endgame | 6785 | 1487 | 429.4 → 87.5 (4.91×) | 171.0 → 96.9 (1.76×) |
| open-midgame | 1323 | 250 | 110.6 → 29.8 (3.72×) | 112.1 → 45.3 (2.47×) |

All four positions have **exactly the same perft count and deterministic search result**, including move intent, score, completed depth, nodes, limit/fallback and TT/qsearch diagnostics. Kiwipete still reports depth zero and a static fallback due to the tactical cap; optimization does not solve that search-quality limitation. Timing is illustrative local-host evidence, not a guarantee of device latency or Elo. Raw samples, fixture FENs and complete search results: [performance data](calibration/2026-12-27-performance.json).

## Correctness verification

- Initial perft depth 4 = 197,281; Kiwipete depth 3 = 97,862; rook/pawn endgame depth 3 = 2,812.
- Compare direct check detection and ordinary legal moves to the previous piece-generator/clone oracle along seeded walks from four distinct FENs, checking exact FEN/Zobrist and undo.
- Explicit numeric-boundary, clone-isolation, pinned-attacker and empty castling-square pawn attack regression. Existing promotion, castling, en passant, repetition, mate, stalemate and forged-move tests remain in place.
- Retain allocation-heavy cloning for legality rather than introduce mutable simulation or a parallel board model. Revisit only with a differential reference and further profiling.

## Next
Whole-engine performance is not equivalent to move quality. AI-04b and AI-05 measured cap behavior, host time-bounded search and an independent Stockfish reference; see [calibration](ENGINE-CALIBRATION.md) and [reference](ENGINE-REFERENCE.md). Real mobile responsiveness and formal rating evidence remain open. Further optimizations (virtual occupancy or bitboards, piece indexing) should be evidence-driven.
