# Knowledge graph: tactical-solving A/B experiment (2026-12-29)

## Question and protocol

Does ranking newly created geometric motifs improve actual tactical choice at equal elapsed-time budget? Compare the unchanged ChessGame search (A) against the same search with graph motif ranking (B). TT priority, captures/promotions, evaluation, quiescence, depth cap 5, node cap 100,000, positional evaluation and zero noise are identical. The experimental ordering only breaks ties after TT/capture priority in normal search; quiescence is unchanged. The graph is built once per ranked position and incrementally updated/undone for each legal candidate. No mate/check signal or label is supplied to the ranker. Fixed weights: fork 80, absolute pin 60, relative pin 35, skewer 55, discovered attack 75, summed for newly created motifs.

The seed is 20261230. Before running either motor, the corpus was generated, independently verified and frozen: 100 unique synthetic FENs, 25 per category (7-piece and 16-piece positions, mate in one and mate in two). All have only one legal first move achieving the shortest forced mate. 41 white-to-move / 59 black-to-move; 3–67 legal root moves. Positions are structurally valid by the domain and the non-moving king is not in check, but retrograde reachability and representativeness of real games are NOT established. This is a forced-mate benchmark, not a broad tactical/Elo benchmark; mate puzzles may not favor motifs aimed at material gain. The independent oracle uses only canonical move generation, make/undo, check and game result; it enumerates all first moves and all legal replies (then checks existence of a mating move). It shares the chess rules layer, not engine search, evaluation, TT or graph. A solution counts only when the returned move matches the exact shortest-mate label, not simply a winning evaluation or claimed proof of mate.

Primary: 150 ms per search, three repetitions, alternating A/B and B/A by puzzle and repetition; both variants warmed up on starting position. Per-puzzle majority of three is the primary solve metric. Secondary: 50 ms, one repetition. Timings include motif computation (which is **not** counted in negamax node totals). Fresh games per run, legal returned moves and full FEN/history/hash/repetition restoration asserted. Existing search checks a soft deadline; 1 baseline trial exceeded 150 ms by >5 ms, zero for B. Node 24.24.0; single Vitest process. No changes to live presets, pruning, difficulty or UI.

## Results

| 150-ms primary (300 trials each) | A | B |
| --- | ---: | ---: |
| Puzzles solved (majority) | 91/100 | 82/100 |
| Successful trials | 272/300 | 250/300 |
| Mean elapsed ms | 56.33 | 69.78 |
| Median elapsed ms | 33.03 | 39.08 |
| Mean returned nodes | 1,053.72 | 798.84 |
| Mean completed depth | 1.673 | 1.507 |
| Mean nodes/s per trial | 21,984 | 13,348 |
| Limited trials | 71 | 112 |
| Fallback trials | 18 | 21 |

| Category | A | B |
| --- | ---: | ---: |
| 7 pieces, mate in one | 25/25 | 25/25 |
| 16 pieces, mate in one | 25/25 | 25/25 |
| 7 pieces, mate in two | 25/25 | 17/25 |
| 16 pieces, mate in two | 16/25 | 15/25 |

Paired majority: both solved 81, A only 10, B only 1, neither 8. Exact two-sided paired binomial/McNemar p=0.01171875 (descriptive for this synthetic sample; not a claim of general chess strength). Repetition-level solves A/B: 90/84, 92/83, 90/83. Secondary 50-ms solves 72/70, paired p=0.6875; not a meaningful difference at this budget.

Example: `8/1R6/8/k7/2q1n3/6r1/b7/K7 b - - 0 1`. Exact mate-in-two move c4c1. A chose it in all 3 runs and completed depth 3; B chose g3g2 in all 3 and completed depth 2. Conversely B solved dense-mate2-16 in all three runs, A in one.

## Decision

Do not enable motif ordering in production as currently implemented. Fewer reported nodes reflect lower throughput and incomplete depth rather than improved efficiency. This test does not disprove all graph representations or all pattern heuristics; it rejects this integration for the tested task/budget. A graph may still be tested as a post-move explanation/training tool (correctness of geometric patterns is separate from proof of their tactical value). Prioritize the existing search/quiescence work for engine strength. If revisiting ordering, evaluate against a no-graph equal-formula control, at fixed nodes as well as fixed time, and on independent real-game material-gain puzzles before changing presets.

## Reproduction

From `chessgame/`:

```sh
CHESS_KG_SOLVE=1 CHESS_KG_CORPUS_ONLY=1 npx vitest run src/domain/chess-ai/__tests__/kgSolve.test.ts --silent=false
CHESS_KG_SOLVE=1 npx vitest run src/domain/chess-ai/__tests__/kgSolve.test.ts --silent=false
python scripts/summarize_kg_solve.py
```

The first command verifies the existing frozen corpus without running either motor; regenerates deterministically only if corpus file does not exist. The second overwrites the local measurement report, not corpus. Raw FENs/solutions: [corpus](calibration/knowledge-graph-solve-corpus.json); [all trials](calibration/knowledge-graph-solve.json); [summary](calibration/knowledge-graph-solve-summary.json).
