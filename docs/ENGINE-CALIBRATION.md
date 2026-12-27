# Engine identity and relative calibration

## Position identity
64-bit deterministic SplitMix64 keys are XORed for piece/square, side, castling rights and legally available en passant file. Make updates only affected squares and state; undo restores the prior recorded position. Exact canonical placement/turn/rights/legal-EP strings within hash buckets guard repetition adjudication against collisions. Halfmove and fullmove counters are excluded from repetition identity, but still preserved in FEN. The implemented search cache separately accounts for halfmove and reversible repetition context; the key is not a complete search state or a security signature.

## Reproduction
From `chessgame/`:
- `npm test`: tactical smoke and summary regressions; no long tournament.
- `CHESS_CALIBRATE=quick npm run calibrate`: 16 games, 24 plies, cap 600 nodes per move.
- `CHESS_CALIBRATE=endgames npm run calibrate`: 16 games, 100 plies, cap 1200 nodes.
- `CHESS_CALIBRATE=full npm run calibrate`: 96 games, 160 plies, cap 16000 nodes. May be slow; no wall clock in search.
- `CHESS_CALIBRATE=expanded-baseline npm run calibrate`: reproduce the pre-fallback 72-game study below; `expanded` runs the current fallback implementation with the same positions and seeds. Full per-level node budgets; four endgames up to 100 plies and two short opening/middlegame probes up to 12 plies.
- `CHESS_CALIBRATE=focused npm run calibrate`: 24 color-swapped initial/middlegame probes with current fallback, 12 plies.
- `CHESS_CALIBRATE=tactics npx vitest run src/domain/chess-ai/__tests__/calibrationTactics.test.ts --silent=false`: seven targeted tactical/move-preference fixtures and 20 real-time search probes; use `tactics-baseline` for the earlier ordered fallback.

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

## Expanded full-preset baseline — 2026-12-27

Run on the engine after AI-01/02 ([5a669e6](https://github.com/isampedro98/ChessGame/commit/5a669e62ec05f9a33337f3c4c6fc5a51a11693bb)), before the fallback change below. Node 24.24.0. Six FENs, colors swapped, seeds 123 and 456 for noisy pairings; only seed 123 for zero-noise pairings to avoid duplicate deterministic games. All five presets used their actual node/depth limits; wall time was measured externally, not used to stop this tournament. 72 games, 37 completed, 35 unfinished. Opening/middlegame probes were intentionally short, not intended to reach a result. Four endgames used a 100-ply limit. Exact FENs, pair records, telemetry and tactical probes are preserved in [the data report](calibration/2026-12-27-expanded.json).

| Higher preset / lower preset | W/D/L | Unfinished | Finished score | 95% clustered bootstrap interval* | All-game score bounds** | Mean completed depth |
|---|---:|---:|---:|---:|---:|---:|
| Beginner / Novice | 8/4/0 | 12 | 83.3% | 56.3–100% | 41.7–91.7% | 0.95 / 1.00 |
| Intermediate / Beginner | 5/3/2 | 14 | 65.0% | 50.0–92.9% | 27.1–85.4% | 1.94 / 0.96 |
| Advanced / Intermediate | 4/2/2 | 4 | 62.5% | 50.0–75.0% | 41.7–75.0% | 2.82 / 1.91 |
| Expert / Advanced | 2/5/0 | 5 | 64.3% | 50.0–87.5% | 37.5–79.2% | 3.73 / 2.87 |

* Deterministic 2,000-resample percentile bootstrap by starting-position cluster (retain both colors and seeds together), conditional on at least one completed game in a resample. Six clusters only; these descriptive intervals are not robust population confidence intervals. Incomplete games cause selection bias. ** Assign every unfinished game zero or one point to give worst/best possible all-game score bounds, not confidence intervals. All bounds span 50%.

### Resource use

| Level | Moves | Mean depth | Mean nodes | Median / p95 ms | Depth-zero fallbacks | Over configured time budget |
|---|---:|---:|---:|---:|---:|---:|
| Novice | 506 | 1.00 | 7.7 | 0.4 / 5.3 | 0 | 0 |
| Beginner | 1130 | 0.96 | 39.2 | 4.3 / 37.8 | 49 | 4 |
| Intermediate | 800 | 1.94 | 122.1 | 13.2 / 77.0 | 14 | 7 |
| Advanced | 373 | 2.85 | 722.1 | 58.2 / 905.7 | 12 | 21 |
| Expert | 197 | 3.73 | 2113.1 | 170.5 / 2339.0 | 6 | 14 |

Timing is host-specific, includes concurrent validation work and may be inflated by contention; deterministic node counts and game results are the primary evidence. The observed over-budget counts do **not** mean the actual time-limited worker violated its time limit: clocks were disabled during tournament searches. Separate timed probes enforce each preset's clock; they are a tiny sample and not a mobile responsiveness benchmark. Higher levels reached greater mean depth except Beginner/Novice, who share depth one and differ by evaluation, noise and tactical expansion.

### Tactical fixtures and diagnosis

Seven targeted cases (white/black mates in one, white/black poisoned rook, hanging queen, promotion and en passant). Three seeds for noisy levels; one for deterministic levels. All levels solved both mates and recovered the hanging queen. Novice took both poisoned rooks at all three seeds; Beginner and above avoided them. Target-move matches were 15/21, 21/21, 6/7, 6/7, 6/7 respectively; this is **not** a strength ranking. Intermediate delayed promotion and Advanced/Expert chose a king move instead of en passant. Those preferences are not proven mistakes; the suite is not an independently adjudicated tactics dataset.

Timed probes also exposed a depth-zero failure in the complex middlegame: Beginner through Expert all aborted at 53 nodes due to a checked leaf at the quiescence cap, well before time or node expiry. Increasing cap in a deterministic sweep to 8 or 10 did not finish even depth one on this fixture. At cap 12, Intermediate through Expert finished depth one with 1281 nodes (Beginner still exhausted its 350-node cap). That is insufficient justification to increase everyone's cap or change relative level budgets.

### Targeted fallback improvement

On a tactical-cap abort before any iteration completes, the engine now attempts one complete static one-ply root sweep using only the remaining shared time/node budget. It uses the strongest static move (without noise) if the sweep finishes, otherwise the original legal ordered fallback. It does not publish a speculative quiescence score: depth remains zero, score null, limited true, and diagnostics distinguish static/ordered fallback. This is not a replacement for tactical search, and it does not solve the underlying checked-leaf cap. No changes to preset depth, time, node budget, noise or tactical depth cap.

On the complex middlegame fixture the four quiescence-enabled levels now complete a static fallback in 101 total nodes, rather than simply returning the first ordered move after 53 nodes. In this specific FEN they choose the same move as before; the regression test includes a position where the fully scored fallback chooses differently and a budget-starved fallback that remains legal. The tactical targets remained unchanged. The expanded baseline is retained rather than silently relabeled as a post-fix tournament.

### Post-fallback focused replay

24 games on the initial/middlegame subset, at most 12 plies with full preset node budgets, all unfinished as expected. The 288 searched moves included 106 depth-zero fallbacks: 99 completed the new static sweep, and 7 retained the original ordered legal fallback. These counts measure fallback coverage, not tactical improvement or match strength.

| Preset | Moves | Mean completed depth | Static / ordered depth-zero fallback |
|---|---:|---:|---:|
| Novice | 48 | 1.00 | 0 / 0 |
| Beginner | 96 | 0.46 | 45 / 7 |
| Intermediate | 72 | 1.07 | 27 / 0 |
| Advanced | 48 | 1.58 | 18 / 0 |
| Expert | 24 | 1.71 | 9 / 0 |

The high depth-zero rate on these deliberately difficult positions is a negative finding: deeper tactics are not guaranteed and a static fallback can be strategically or tactically wrong. Prioritize bounded search/terminal and move-generation work before training hints depend on the scores. A complete post-fix tournament remains open.

### Conclusion

Expert no longer tied Advanced in the completed subset when the common 1200-node ceiling was removed (64.3% vs 50% previously), but the positions, seeds and search algorithms also changed, so the comparison is not causal. Keep existing relative presets; no numerical Elo or calibrated player rating. Run a larger, independent holdout of full games and an external engine benchmark (AI-05), and measure actual mobile latency before formal difficulty claims. AI-04's expanded baseline is delivered; adequate independent samples and full post-fallback calibration remain open.
