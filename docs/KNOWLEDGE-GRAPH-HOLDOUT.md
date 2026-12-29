# Knowledge graph: second, frozen holdout (2026-12-29)

## Experimental question
Is the pilot's improvement attributable to the tactical ordering formula, explicit graph representation, or both? A = current engine; B = direct reverse-geometric square pressure queries with a small lazy numeric cache; C = existing pilot's directed piece-to-square adjacency graph. B and C implement exactly the same ranking formula (material exposure reduction and destination pressure), while keeping capture/promotion and TT/PV priorities. They only differ in representation; no graph is enabled by default. Neither changes legality, terminal detection, evaluation, or quiescence ordering.

## Reproduction
From `chessgame/`, Node v24.24.0 x64:
```sh
CHESS_KG_HOLDOUT=1 CHESS_KG_REPORT=/tmp/kg-holdout.json npm test -- --run src/domain/chess-ai/__tests__/kgHoldout.test.ts --reporter=verbose --silent=false
python scripts/summarize_kg_holdout.py /tmp/kg-holdout.json
CHESS_KG_MEMORY=1 NODE_OPTIONS=--expose-gc CHESS_KG_REPORT=/tmp/kg-holdout.json node node_modules/vitest/vitest.mjs run src/domain/chess-ai/__tests__/kgMemory.test.ts --reporter=verbose --silent=false
```
Frozen 100 distinct, nonterminal snapshots from distinct seeded trajectories (25 each early playout, mid playout, late playout, endgame-derived; some endgame starts reuse earlier fixtures, but none of the final snapshots match the 24 archived Stockfish positions). Seed 20261229 plus category/attempt offsets; sorted legal moves, seeded random moves with 50% preference for captures outside early opening. These are synthetic, not a representative sample of human play. Full initial FEN and move log are archived, not just final FEN. No tuning on the sample. The every-fifth-position subset (20, five per stratum) was predeclared in code.

All searches: zero noise, positional evaluation, TT, quiescence cap 12. Fixed-work: depth 3/5,000 nodes on all 100; depths 4/10,000 and 5/16,000 nodes on subset. Clock disabled, external wall time recorded once per variant per case after common warmup, rotated order. Same subset real 150 ms with 100k nodes and target depth 5. This differs from default preset cap 6; no preset changes. 480 timed search executions plus reference runs, warmup and separate memory runs.

Every run verifies exact state, Zobrist and repetition context, resolved legal choice. Initial rankings B/C agree for all legal root moves. All 140 fixed-node B/C pairs had identical move, score, depth, nodes, limit and diagnostic fallback fields. For fully completed fixed-depth comparisons, all three have same score (88/88, 11/11, 6/6 for depths 3, 4, 5 respectively); tie choices can differ. Bootstrap resamples paired positions 2,000 times; intervals describe only the synthetic corpus, no claims about population or hardware.

## Results
| Target | Positions | A nodes | B/C nodes | C vs A nodes | A ms | B ms | C ms | C vs A time | C vs B time |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 3 | 100 | 144223 | 126928 | -11.99% | 9494.72 | 8746.72 | 8448.49 | -11.02% | -3.41% |
| 4 | 20 | 113663 | 102311 | -9.99% | 8087.55 | 8054.23 | 7610.54 | -5.90% | -5.51% |
| 5 | 20 | 234393 | 225130 | -3.95% | 15015.37 | 16010.55 | 14792.76 | -1.48% | -7.61% |

At depth 3: C/A node interval [-18.92%, -3.68%], time [-20.33%, -0.75%]; C/B time [-6.36%, -0.54%]. A completed depth 3 on 89 positions, B/C on 91; fully completed by all on 88. The median C/A node change is -4.98%, time -3.07%; C faster than B on 87/100. On 88 all-complete, C/A nodes -11.05%, time -11.39%; C/B time -4.24%. At target depth 5, only six finished all three; C/A aggregate time interval [-8.87%, 4.77%], not decisive. Total nodes are not directly comparable if completed depth differs; use all-complete subgroup for fixed-horizon evidence.

Depth-3 per stratum C/A nodes/time and C/B time: opening -7.21%/-3.80%/-2.15%; midgame -20.60%/-20.48%/-3.48%; late playout -11.01%/-16.64%/-6.21%; endgame -7.97%/-0.66%/-8.43%.

150 ms: mean completed depth A 3.15 vs B/C 3.25. All three chose the same move on all 20 positions. A/B/C mean paired comparable loss versus stronger same-engine root search (depth >=3, common reference depth/score) 9.35 CP each (17/20); each missed one reported mate, none newly conceded one. This is not independent Stockfish validation, and no strength gain is shown. Stockfish binary unavailable for this run; previous reference archive cannot evaluate new positions.

Memory: separate 10 cases (every tenth position), force GC before each run, sample heapUsed + arrayBuffers every 16 ordering calls and at end, no concurrent timing comparison. Median sampled additional heap+buffer MiB A 7.83, B 7.93, C 7.74; mean 8.21, 9.38, 8.68; maximum 11.75, 15.91, 13.54. These are noisy process allocations, not retained graph size or peak RSS; no reliable memory claim. The experiment does not measure a full temporal KG.

## Findings and next steps

- Most node savings are explained by the ranking heuristic; explicit graph has zero additional node savings because it computes the same ordering.
- The graph is modestly faster than the direct comparator in this implementation, especially at deeper targets. Further repeated measurements, alternative optimized controls and profiling are needed for robust representation claims; depth 5 has little completion coverage.
- A graph can still offer semantic relations, temporal explanations, incremental updates, tactical extraction, and potentially richer orderings. None of those capabilities are tested here.
- Keep KG experimental and do not change gameplay presets. Next isolate incremental graph updates against current rebuild, direct pressure cache, and simple move-ordering controls; benchmark on a real-game corpus and independent engine reference, with mobile timings.

Raw: [holdout](calibration/knowledge-graph-holdout.json), [paired summary](calibration/knowledge-graph-holdout-summary.json), [memory](calibration/knowledge-graph-memory.json).
