# Knowledge graph move-ordering pilot (local experiment)

## Method

Compared the existing search with a test-only pressure graph on 12 positions (eight existing fixtures and four snapshots at plies 10, 20, 30 and 40 of the supplied game). The directed graph maps each piece to geometrically attacked/defended squares, including the first occupied square and pinned attackers. It is rebuilt per ordered normal search node and ranks moves of equal capture/promotion priority by estimated reduction in exposure (material value, cheapest hostile attacker and friendly defenders) and destination pressure. Transposition/PV ordering remains first; quiescence move ordering, evaluation, legal move set, pruning and terminal rules remain unchanged. This is a partial graph, not a full temporal knowledge graph or static exchange evaluator. No production caller enables it.

Search depth 3, noise 0, node cap 100,000, TT enabled, Q cap 12. Wall-clock timeout disabled via deterministic clock to isolate node work. Each pair was warmed once, measured three times alternating execution order (A/B, B/A, A/B), and compared by median external runtime. All runs checked exact snapshot, hash, repetition context and legal returned moves. Runtime figures are local, not mobile benchmarks; memory allocation and independent engine strength were not measured.

Run from `chessgame/`:

```sh
CHESS_KG_EXPERIMENT=1 npm test -- --run src/domain/chess-ai/__tests__/knowledgeGraphExperiment.test.ts --reporter=verbose --silent=false
```

## Observations

| Configuration | Pairs | Baseline nodes | Graph nodes | Node delta | Baseline sum of median ms | Graph sum of median ms | Time delta |
|---|---:|---:|---:|---:|---:|---:|---:|
| Quiescence off | 12 | 16,691 | 16,798 | +0.64% | 634.95 | 695.22 | +9.49% |
| Quiescence on (all) | 12 | 22,848 | 20,313 | -11.10% | 1,735.56 | 1,486.41 | -14.36% |
| Quiescence on (only both completed depth 3) | 10 | 18,713 | 15,492 | -17.21% | 1,385.73 | 1,148.79 | -17.10% |

Both configurations returned the same move, score and completed depth in every pair (24/24). With quiescence, Kiwipete and the game snapshot at ply 30 finished below depth 3 in both variants. In the 10 completed quiescence pairs, 7 had fewer nodes and 7 lower median time. Per-position node reductions varied significantly: open knights -46.25%, the user's ply 10 -38.58%, minor endgame -28.67%; initial +1.60%. The user-game ply 30 partial-search pair consumed +23.20% nodes. The unweighted median change across completed quiescence pairs was -2.49% nodes and -2.18% time; aggregate gains were driven by a few relatively expensive positions.

Raw results: [knowledge-graph-pilot.json](calibration/knowledge-graph-pilot.json).

## Interpretation

Promising conditional evidence for further research, not a general speedup or a stronger chess engine. Next: frozen independent holdout, a cheap nongraph ordering control, higher depths, budgets representative of mobile use, memory profiling and independent evaluation of strength under fixed time. Preserve exact result and move-set parity for completed fixed-horizon searches. Do not enable this prototype by default.
