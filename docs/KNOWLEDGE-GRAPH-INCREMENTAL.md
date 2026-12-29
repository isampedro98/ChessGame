# Incremental tactical graph and middlegame stress pilot (2026-12-29)

## Experiment
Four representations of the same fixed-width geometric attack/defense ordering formula. C0 original adjacency-array graph (prior experiment), C1 full rebuild with the same Set-based representation as C2, C2 incremental graph with reversible deltas, C3 C2 plus local bounded 4,096-entry cache of geometric outgoing ray prefixes. C1 is the matched representation control; C0 is prior practical baseline. Cache identity is piece type/team/square and exact ray-prefix lengths (not mutable piece references or history). The cache saves rebuilding edge arrays on hits but must find blockers to form a key.

Incremental graph invalidates changed squares and previous/new adjacent slider dependencies; normal moves, captures, castling, en passant and promotions handled. Undo removes added records and reinstates removed immutable records. Update hooks run only for search branches where a subsequent ordinary negamax node may order moves, not at depth-zero or quiescence leaves. Normal engine canonical legality and move ordering formula unchanged. This is a local opt-in experiment, not a full knowledge graph or production implementation.

## Corpus and method
44 frozen snapshots: 24 new seeded synthetic middlegames (18-38 plies; minimum 16 pieces, 18 legal moves and >=5 captures plus checks, where these counts may overlap); 8 preselected critical positions in user game (before the relevant tactical misses/material drops); 12 existing holdout controls (every eighth from prior holdout, first 12). Selection does not use measured performance. Distinct synthetic trajectories; seeded playout with capture preference, not representative of human play. Synthetic stress averages 35.5 legal moves, 3.8 capture candidates, 3.1 check candidates vs controls 24.8, 1.4, 0.8. Separate eight special FENs are correctness fixtures (castling, en passant, pinned EP, promotion capture, double check, discovered ray, absolute pin, complex castling).

Depth 3, 6,000 nodes all 44; depth 4, 14,000 nodes predeclared every fourth (11). Q cap 12, TT, noise off, no search clock; actual external elapsed time. Warm each variant, two repetitions per configuration with rotated then reversed order. 55 configurations x 4 x 2 = 440 timed runs plus warmup. Paired bootstrap on positions (2,000 resamples), exploratory uncertainty, not a population claim. Separate memory process samples 9 positions with explicit GC, peak observed additional heapUsed + arrayBuffers every 16 ordering calls and at search end (not peak RSS).

From chessgame:
```sh
CHESS_KG_INCREMENTAL=1 CHESS_KG_REPORT=../docs/calibration/knowledge-graph-holdout.json npm test -- --run src/domain/chess-ai/__tests__/kgIncrementalExperiment.test.ts --reporter=verbose --silent=false
python scripts/summarize_kg_incremental.py /tmp/kg-incremental.json
CHESS_KG_INCREMENTAL_MEMORY=1 NODE_OPTIONS=--expose-gc node node_modules/vitest/vitest.mjs run src/domain/chess-ai/__tests__/kgIncrementalMemory.test.ts --reporter=verbose --silent=false
```

Correctness: expected adjacency fingerprint matches full rebuild and LEGAL move-rank parity with independent prior array implementation on all root legal make/undo (1,388 root alternatives across benchmark positions), special FENs, seeded walk up to 60 moves and reverse. All 55 fixed-budget configurations produce exactly identical search results and diagnostics across four variants, every repeated run deterministic except externally measured time. FEN/history/hash/repetition preserved; update/undo counts match. Depth 3 all completed 35/44 (some mate early or limits); depth 4 all completed 6/11.

## Results
| Target | Nodes per variant | C0 original ms | C1 matched rebuild ms | C2 incremental ms | C3 cached ms |
|---|---:|---:|---:|---:|---:|
| 3 | 73,142 | 4,783.78 | 4,992.41 | 4,739.32 | 4,822.18 |
| 4 | 62,099 | 4,953.56 | 5,141.70 | 4,954.31 | 4,926.86 |

| Target | C1 recomputed piece records | C2/C3 recomputed | Change | C3 hits |
|---|---:|---:|---:|---:|
| 3 | 96,423 | 9,284 | -90.37% | 5,051/9,284 (54.41%) |
| 4 | 204,985 | 17,908 | -91.26% | 15,590/17,908 (87.06%) |

C2 faster than matched C1 by 5.07% (paired bootstrap interval [-8.76,-1.84]%) at target 3; 3.64% [-6.62,-0.18]% at target 4. Compared with original C0, C2 -0.93% [-2.10,+0.35]% at 3 and +0.02% [-3.16,+3.23]% at 4. C3 vs C2 +1.75% [-0.21,+3.94]% at 3 and -0.55% [-1.50,+0.98]% at 4. No additional node/strength change (same ordering). Synthetic tactical group C2 vs C1 -3.53% at 3, vs C0 -1.01%; user positions -9.17% vs C1, -1.61% vs C0. Q nodes 68,940/73,142 (94.26%) at target 3 and 53,320/62,099 (85.86%) at target 4; graph currently does not touch Q ordering. Potential for optimization elsewhere; not measured as time fraction.

Memory sampled median (MiB): C0 8.40, C1 13.66, C2 12.63, C3 8.01. Mean 10.97, 11.00, 11.02, 10.31; max 15.91, 16.03, 16.13, 16.22. No robust memory conclusion from nine noisy samples.

## Decision
Retain C2 as validated experimental architecture for future temporal graph/coach and incremental reasoning; do not enable by default on speed evidence alone. C3's cache hit rate increases with depth but the key/scan cost offsets gains, not justified as a default. Next separate actual quiescence time profiling and graph-guided quiescence ordering (without pruning legal check evasions), using fixed-horizon parity, q-cap/abort diagnostics and independent strength tests. Do not treat a Q cap cutoff as exact evaluation. No claims of Elo or stronger decisions, no production preset change.

Raw: [benchmark](calibration/knowledge-graph-incremental.json), [paired summary](calibration/knowledge-graph-incremental-summary.json), [memory](calibration/knowledge-graph-incremental-memory.json).
