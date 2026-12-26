# Engine identity and relative calibration

## Position identity
64-bit deterministic SplitMix64 keys are XORed for piece/square, side, castling rights and legally available en passant file. Make updates only affected squares and state; undo restores the prior recorded position. Exact canonical placement/turn/rights/legal-EP strings within hash buckets guard repetition adjudication against collisions. Halfmove and fullmove counters are excluded from repetition identity, but still preserved in FEN. A future search cache must separately account for halfmove and repetition context; the key is not a complete search state or a security signature.

## Reproduction
From `chessgame/`:
- `npm test`: tactical smoke and summary regressions; no long tournament.
- `CHESS_CALIBRATE=quick npx vitest run src/domain/chess-ai/__tests__/calibration.test.ts`: 16 games, 24 plies, cap 600 nodes per move.
- `CHESS_CALIBRATE=endgames npx vitest run src/domain/chess-ai/__tests__/calibration.test.ts`: 16 games, 100 plies, cap 1200 nodes.
- `CHESS_CALIBRATE=full npx vitest run src/domain/chess-ai/__tests__/calibration.test.ts`: 96 games, 160 plies, cap 16000 nodes. May be slow; no wall clock in search.

The harness prints JSON configuration, individual game records and summary. Each adjacent level pair plays both colors on identical FENs and seeds. Per-level configured node/depth caps remain in place; the profile cap can truncate stronger levels. A game reaching the ply limit without a rules result is unfinished, not drawn. Finished-game score is (wins + draws/2)/finished; it is null when no game finishes. A high unfinished fraction creates selection bias even when a score exists. Tactical fixtures are not a representative rating dataset.

## Initial quick-profile run
Seed 123, two endgame positions, node cap 600, 24 plies. 16 games: one draw, 15 incomplete. Mean completed depths (higher preset / lower preset):

| Pair | W/D/L | Unfinished | Depths |
|---|---:|---:|---:|
| beginner / novice | 0/0/0 | 4 | 1.00 / 1.00 |
| intermediate / beginner | 0/1/0 | 3 | 2.00 / 1.00 |
| advanced / intermediate | 0/0/0 | 4 | 2.92 / 2.00 |
| expert / advanced | 0/0/0 | 4 | 3.27 / 2.96 |

All five presets solved the mate-in-one fixture. Intermediate, advanced and expert avoided the poisoned rook; novice and beginner captured it. Neither this result nor the quick matrix establishes a reliable ordering in match strength or an Elo. No rating labels were changed.

## Extended endgame-profile run
Seed 123, same two endgame FENs, cap 1200 nodes, 100 plies. 14 of 16 games completed:

| Pair | W/D/L | Unfinished | Finished score | Mean depths |
|---|---:|---:|---:|---:|
| beginner / novice | 1/3/0 | 0 | 62.5% | 1.00 / 1.00 |
| intermediate / beginner | 2/2/0 | 0 | 75% | 1.98 / 1.00 |
| advanced / intermediate | 2/0/0 | 2 | 100% | 2.93 / 2.00 |
| expert / advanced | 2/0/2 | 0 | 50% | 3.26 / 2.85 |

The expert/advanced tie and unfinished advanced/intermediate games are important negative evidence. The 1200-node cap suppresses the expert preset's normal 16000-node allowance. Do not tune the engine to these two positions alone. Next evaluate more seeds, varied openings and full preset budgets, and use an independent engine or human-rated dataset for external calibration.
