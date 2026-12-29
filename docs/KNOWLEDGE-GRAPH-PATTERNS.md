# Tactical motif detection — graph experiment

## Scope and methodology
Pivot from search performance to semantic patterns. Prototype on the reversible geometric attack graph; no runtime behavior change, no new dependencies. Graph piece records expose readonly identity/type/team/location and attack edges. Recognize:
- Fork: >=2 attacked enemy non-pawn pieces, including kings. This definition deliberately excludes pawn targets, and does not assume the attacker is safe.
- Absolute pin: slider -> enemy front nonking piece -> enemy king on same ray with no intervening pieces.
- Relative pin: same line motif with higher-valued rear target (nonking).
- Skewer: same line motif with higher-valued front target.
- Discovered attack: an unmoved friendly slider gains an edge to an existing enemy nonpawn target on the same square when the moving friendly piece vacates its ray. Does not attempt all possible discovered or double checks (e.g. special-move secondary effects).
Only motifs newly created relative to pre-move identities are counted; changes in fork target set may count as a new motif. Pattern labels are geometric, not equivalent to forced wins. Canonical Game legality, check and terminal result remain authoritative.

Independent pairwise board implementation (same definitions, separate relation computation, no graph) checks exact motif keys after every legal move. Ten hand-labeled positive/negative fixtures include counterplay, blocked ray, existing pattern, pawn target boundary and draw via insufficient material. Exact state, hash, repetition and graph restoration on make/undo checked for the 44 previously frozen middlegame stress/control snapshots (1,388 legal moves). Agreement is algorithmic parity for these definitions, not an externally labeled chess puzzle accuracy claim.

Fork confirmation: for a legal candidate and each opponent reply, check legal captures by the named attacker of named nonking targets. After each capture, account for every legal immediate opponent move and terminal results. Success requires a net >=100 CP for all branches, versus material before the first move, or forced mate within this constrained line. This bounded four-ply witness is intentionally conservative; not confirming is not proof of an unsound tactic, and later responses beyond the horizon are unknown. Draws are not successes even if material improves. Pin/skewer/discovered material verification is future work.

## Results
44 positions, 1,388 candidate moves, exact graph/oracle agreement on all 1,388. 39 positions had a motif-creating move; 262 moves created 331 motifs (multiple motifs per move possible):
| Motif | Occurrences |
|---|---:|
| Relative pin | 141 |
| Fork | 95 |
| Skewer | 49 |
| Absolute pin | 34 |
| Discovered attack | 12 |

Of 95 fork motifs, constrained verification confirmed six (five positive net material, one mate); 89 were not confirmed under the witness. These counts show why geometric pattern detection cannot serve as a winning-move oracle. User game outside this benchmark at move 21: Nc6+ creates a fork (knight c6 -> king b8, rook d8) and discovered attack (queen d1 -> rook d8), both opponent replies permit named capture with minimum +500 CP after immediate response. The two missed Bf7# moves at 12 and 13 are confirmed mates by canonical rules.

Candidate coverage against archived same-engine depth-3 searches (not independent strength):
| Filter | Candidates out of 1388 | Archived choice coverage (43 with scores) | All-completed depth3 (35) |
|---|---:|---:|---:|
| Geometric motifs only | 262 | 15/43 | 13/35 |
| Capture or check | 187 | 30/43 | 23/35 |
| Union | 358 | 34/43 | 26/35 |
Hard filtering would discard nine of 35 fully completed choices even using union; do not prune exclusively by detected motifs. Reference best choice can be one of multiple ties; no claim of unique optimality. Five immediate mate candidates in corpus, four archived choices are mates (early termination at lower depth). No external Stockfish validation.

## Reproduce
From chessgame:
```sh
CHESS_KG_PATTERNS=1 npm test -- --run src/domain/chess-ai/__tests__/kgPatterns.test.ts --reporter=verbose --silent=false
python scripts/summarize_kg_patterns.py ../docs/calibration/knowledge-graph-patterns.json
```
Raw [results](calibration/knowledge-graph-patterns.json), [summary](calibration/knowledge-graph-patterns-summary.json).

## Next
Implement evidence-based reason generation for TRAIN-01 with graph patterns, exact legal examples and bounded tactical witnesses. Extend witness to pins/skewers/discoveries and nonlocal defenses; test on independent real tactical puzzles with expected solutions. Consider pattern-priority move ordering only as an experiment; never eliminate legal evasions or quiet defensive alternatives based on motif absence. Performance/Q-search work intentionally deferred.
