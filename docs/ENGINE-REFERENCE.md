# AI-05 — independent Stockfish reference (2026-12-28)

The lab's TypeScript engine remains the sole gameplay authority. Stockfish is an **offline experimental reference**, not a runtime dependency, replacement or source of player ratings.

## Reproduction and methodology

- Official [Stockfish 19 release](https://github.com/official-stockfish/Stockfish/releases/tag/sf_19), Linux x86-64 universal archive, SHA-256 `9defc0d4e55d49c65a6d042f3e571a39fcea499ade6dbe741b53b8c65e03611f` verified. UCI handshake returned `id name Stockfish 19`. Binary and neural-network weights are not committed.
- From `chessgame/` with Node 24 and the executable installed locally:

```bash
CHESS_STOCKFISH=/absolute/path/to/stockfish \
CHESS_REFERENCE_REPORT=/tmp/chessgame-reference.json \
npx vitest run src/domain/chess-ai/__tests__/stockfishReference.test.ts --silent=false
```

- 24 curated decision positions: 12 tournament starts, both mate-in-one examples and poisoned rooks, hanging queen, promotion, en passant (legal and pinned), castling, double check, rook/pawn complex and black promotion. Three seeds (123, 456, 789) for noisy levels and one for deterministic levels. Full preset node/depth budgets, fixed clock for reproducibility.
- 58 legal-move sets (24 root positions plus 34 seeded walk positions). Compare coordinate/promotion intents exactly against Stockfish's `go perft 1`; check undo and exclude positions with the nonmoving king in check. This is a finite sample, not comprehensive rule certification; draw policy is deliberately separate.
- Stockfish unrestricted `go nodes 30000` chooses a reference move, using one thread, 16 MB hash, full strength and a reset before each search. Then score that reference move and each distinct lab candidate using separate forced-root `searchmoves` searches with the same budget and reset. Scores are from the root side to move; only exact PV scores matching that bestmove are used. Two unrestricted searches did not return matching exact PV scores, so no score was attributed to the unmatched PV; all forced-root searches returned usable exact scores.
- Centipawn delta = reference forced score minus lab candidate forced score; clip negative deltas to zero for estimated loss, retain signed deltas for scrutiny. Negative deltas arise because finite-node searches can disagree; this is not ground truth. Mate values are never treated as centipawns. Record separate winning-mate-not-reported and new-losing-mate flags. Exact move match is not the sole metric; different moves may be equally good.

## Results

58/58 complete legal-move sets agreed. All 216 in-house choices were legal. Both colors' mate-in-one positions solved; there were no new losing mates or missing reported winning mates. Two mate positions per seed are excluded from centipawn metrics.

| Level | Decisions | Same move as reference | CP-comparable | Mean estimated CP loss | Loss >100 CP | Depth-zero fallback |
|---|---:|---:|---:|---:|---:|---:|
| Novice | 72 | 29 (40.3%) | 66 | 100.4 | 14 | 0 |
| Beginner | 72 | 35 (48.6%) | 66 | 82.4 | 15 | 6 |
| Intermediate | 24 | 13 (54.2%) | 22 | 32.2 | 1 | 1 |
| Advanced | 24 | 13 (54.2%) | 22 | 6.4 | 0 | 1 |
| Expert | 24 | 13 (54.2%) | 22 | 6.2 | 0 | 1 |

Median estimated CP loss is zero for all levels, reflecting selected easy/endgame positions and ties; the mean is sensitive to large tactical errors. Negative signed CP deltas occurred 11, 9, 3, 2 and 3 times respectively. Every forced-root comparison had a reported score; CP-incomparable cases are mates. These are selected positions, not a representative human-rating corpus. The paired tournament evidence and declining mean reference loss are encouraging; the tiny Advanced/Expert gap is not a reliable separation.

### Examples
- Complex Kiwipete: Novice chose f3f6 (estimated loss 696 CP); the four stronger presets used a static fallback e2a6 that matched Stockfish's reference move. That match does not imply that the fallback is tactically verified.
- Castled middlegame: Novice c4f7 and Beginner f3e5 (static fallback) were estimated at 671 and 672 CP loss; Intermediate, Advanced and Expert chose c1e3 (20 CP loss).
- Corrected poisoned rooks: Intermediate through Expert matched Stockfish in both colors. Stockfish independently rejected the invalid historical trap positions; tests now move the nonmoving king away from check. Historic raw evidence was retained and annotated.
- En passant/promotion: several alternatives did not match the earlier target moves, but the reference forced-root score did not establish a loss. Avoid simplistic exact-move correctness labels.

Raw [Stockfish decision/legality report](calibration/2026-12-28-stockfish.json) contains FENs, exact selected UCI moves, reference and forced PV scores/depths/nodes, signed and clipped deltas, fallback flags, and summary. No runtime dependency or formal Elo claim. The next pedagogical task (TRAIN-01) can use the existing in-house bounded search; keep limited results explicit and do not invent reasons for unsearched moves.
