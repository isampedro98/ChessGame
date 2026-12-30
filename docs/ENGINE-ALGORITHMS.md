# ChessGame Lab — inventory of engine algorithms

Original inventory reviewed 2026-12-27; updated for the 1.0.0 functional baseline on 2026-12-30. This is an in-house classical deterministic search engine with optional noise in weaker presets, not a trained neural network. The domain is the only legality authority.

## Implemented

| Algorithm / technique | Where | Why |
|---|---|---|
| Directional traversal and displacement rules | [SlidingPiece](../chessgame/src/domain/chess/pieces/SlidingPiece.ts), individual piece classes | Enumerate pseudo-legal moves; sliding pieces stop at blockers, pawns and knight/king use specialized rules. |
| Legal move generation by simulation | [Game](../chessgame/src/domain/chess/Game.ts) | Add castling, legal en passant and four promotions; clone board for each tested candidate and reject self-check/king capture. Canonical validation on execution tests the matching candidate only; terminal detection stops at the first legal move. |
| Target-centric attack detection | Game.ts, Board.ts | Check reverse pawn/knight offsets and eight blocked rays (adjacent kings included) by numeric square index instead of generating every enemy pseudo-legal move. |
| Make/undo and state stack | Game.ts | Simulate alternatives and restore board, turn, castling, en passant, clocks and repetition history. |
| Terminal result detection | Game.ts | Checkmate precedes stalemate and casual draw detection (threefold/50-move automatically accepted, common insufficient-material cases). Tournament claim/automatic draw distinction remains CORE-01. |
| 64-bit incremental Zobrist hashing (SplitMix64 keys, XOR) | [zobrist.ts](../chessgame/src/domain/chess/zobrist.ts), Game.ts | Identify placement, side, castling and legally available en passant without recomputing the piece hash from scratch. Exact canonical position within hash buckets prevents hash collisions from adjudicating false repetitions. Clocks intentionally excluded from repetition identity. |
| Static evaluation | [evaluation.ts](../chessgame/src/domain/chess-ai/evaluation.ts) | Score approximate material in centipawns (P=100, N=320, B=330, R=500, Q=900); positional mode adds Manhattan-style centrality, advancement, king/endgame activity or safety proxies, bishops pair, doubled/isolated pawns. Positive for White. Not exhaustive mobility, attack maps or neural evaluation. |
| Negamax (zero-sum Minimax) | [search.ts](../chessgame/src/domain/chess-ai/search.ts) | Explore legal alternatives, assuming the other side selects its strongest reply within the searched tree. Negate opponent score recursively to use one maximization routine. |
| Alpha-beta pruning | search.ts | Maintain alpha/beta bounds and skip branches that cannot affect the best score at this search depth. Move ordering matters; pruning does not itself make evaluation more accurate. |
| Move ordering (capture/promotion priority, previous iteration best at root) | search.ts | Favor promising moves early to improve pruning; capture priority resembles MVV-LVA (10 × victim value minus attacker value), with promotion bonus and deterministic tie-break. |
| Quiescence Search | search.ts | At depth zero, extend legal captures, promotions and every legal check evasion; avoid static stand-pat while checked. Tactical depth and shared budgets bound the extension. Disabled for Novice. |
| Transposition Table | [transpositionTable.ts](../chessgame/src/domain/chess-ai/transpositionTable.ts), Game.ts | Search-local Zobrist-indexed cache with exact identity, history-safe score bounds, mate normalization and bounded FIFO replacement. Reuse hints across depths/contexts, scores only at equal depth and matching draw context. |
| Iterative deepening with time/node/depth caps | search.ts, [levels.ts](../chessgame/src/domain/chess-ai/levels.ts) | Try depth 1, 2, ...; retain the latest fully completed iteration; legal fallback if none finishes; after an early tactical-cap abort, attempt a complete static root sweep within the remaining budget and label it separately. Cooperative time limit, not a hard realtime guarantee. |
| Mate-distance scores | search.ts | Give mate a score around ±100000, prefer faster winning mates and delay losing mates; draw scores zero. |
| Heuristic training feedback and fallback | [training.ts](../chessgame/src/app/chess-ui/training.ts) | Compare one-move scores, material, center, development, castle, early queen, king/pawn activity and attacked-piece penalties. Explanations are heuristic and separate from the actual deeper search; The separate opt-in pre-move coach uses full-window legal root ranking and grounded facts (see [MOVE-COACH](MOVE-COACH.md)). |
| Perft (recursive legal leaf count) | [perft.test.ts](../chessgame/src/domain/chess/__tests__/perft.test.ts) | Verify move legality and make/undo against known counts (initial 20, 400, 8902 at depths 1–3; Kiwipete 48, 2039 at depths 1–2). Not an AI-strength benchmark. |
| Seeded paired calibration | [calibration.ts](../chessgame/src/domain/chess-ai/calibration.ts), [calibration report](ENGINE-CALIBRATION.md) | Compare adjacent presets across identical FEN/seed with colors swapped; separate unfinished games from draws. Sample too limited for Elo or reliable complete strength ordering. |

A cancelable Web Worker executes search off the UI thread, reconstructing the initial FEN plus move history and returning a move intent revalidated in the active game. Worker isolation is architecture, not a search algorithm.

### Configured relative levels (not Elo)

| Level | Depth in plies | Time ms | Nodes | Evaluation / root noise |
|---|---:|---:|---:|---|
| Novice | 1 | 100 | 200 | Material / ±80 cp |
| Beginner | 1 | 180 | 350 | Positional / ±25 cp |
| Intermediate | 2 | 350 | 1800 | Positional / none |
| Advanced | 3 | 800 | 5000 | Positional / none |
| Expert | 4 | 1800 | 16000 | Positional / none |

Depth and budget are caps, not guaranteed achieved depths. Root score is from the side to move; static evaluation alone is White-relative. Terminal mate score is not an ordinary centipawn advantage.

## Search enhancements (implemented)

### AI-01: Quiescence Search (tactical reliability)

Enabled by default except Novice (retains the intentional greedy baseline). At depth zero, search legal captures including en passant, promotions and all legal check evasions. When not checked, use stand pat and alpha-beta; at the tactical cap (default 6 additional plies, configurable 0–12), return static evaluation only if not checked. If a checked node reaches the cap, abort the iteration, retain the last completed iteration and mark it limited. If no iteration completed, use any remaining budget for a static one-ply fallback; never label its score/depth as a completed tactical iteration. All tactical nodes count toward the existing time/node budgets. This is a bounded heuristic, not an exhaustive tactical solver: quiet threats and zugzwang may still be missed.

### AI-02: Transposition Table (search reuse)

Each search owns a bounded table (default 8,192 entries, configurable 0–65,536), discarded after returning. Zobrist is the index; verify exact legal-position identity before even using a move hint. Bounds require equal remaining normal-search depth, identical halfmove clock and the exact multiset of known positions since the last pawn move or capture. Earlier positions cannot recur after such an irreversible move. Different reversible histories can share legal move ordering but not scores. Scores are EXACT, LOWER or UPPER; return bounds only if they prove a cutoff in the current window. Normalize positive and negative mate scores by ply. Only completed regular-search nodes are stored; quiescence is not cached. Prefer deeper entries and exact over bound entries for the same context/depth; use bounded FIFO eviction with refreshed replacement age.

Search diagnostics expose tactical nodes, tactical-cap hits, verified TT hints, TT score cutoffs and table size. Options allow disabling either algorithm for controlled regression comparisons. A hit need not save nodes; shallow searches may have no hits because the table starts empty.

### Deterministic regression measurement (2026-12-27)

Material-only evaluation, no root noise, fixed clock, 20,000-node cap; quiescence active in both TT runs. Tests check equal completed depth and score (ties need not select the same move), valid moves and restored state. Reproduce with `npm test -- --run src/domain/chess-ai/__tests__/searchEnhancements.test.ts --silent=false`.

| FEN | Depth | Without TT | With TT | Verified hints / score cutoffs |
|---|---:|---:|---:|---:|
| `4k3/pp6/8/8/8/8/PP6/4K3 w - - 0 1` | 4 | 560 | 486 | 71 / 2 |
| `4k3/8/8/8/8/8/4P3/4K3 w - - 97 1` | 4 | 231 | 215 | 30 / 0 |
| `3q4/3r3k/8/8/3Q4/8/8/K7 w - - 0 1` | 2 | 298 | 298 | 0 / 0 |

The third row was recalculated on 2026-12-28 after correcting the historical illegal FEN (nonmoving king already in check); the other two results reproduced exactly. The corrected fixture also verifies that depth-one quiescence avoids the poisoned rook that static depth-one search captures. Coverage includes legal check evasions, promotion and en passant, cap/budget abort and exact undo, forced hash collision, mate normalization, bounds, bounded memory and actual repetition history. These are small deterministic fixtures, not wall-time or Elo evidence; an expanded baseline and a targeted fallback regression are documented in [engine calibration](ENGINE-CALIBRATION.md); post-optimization replay/holdout and [Stockfish reference](ENGINE-REFERENCE.md) are now documented; formal strength and device timing remain unproven. Novice retains the previous baseline; other difficulty budgets are unchanged.

### Subsequent work
- AI-03: profiled and optimized numeric square access, attacks and canonical legality checks; measured fixed-work speedups with exact parity in [engine performance](ENGINE-PERFORMANCE.md). Further clone/board-model changes deferred.
- AI-04/05: optimized-engine replay/holdout and independent Stockfish 19 validation delivered. Keep existing presets; no formal Elo claim. Tactical-cap limits are still relevant for TRAIN-01.
- TRAIN-01: implement ranked legal candidates and principal variations (not yet returned by searchBestMove), then derive faithful reasons from actual evaluated features and tactical lines, with progressive hints. Keep evaluation depth/budget/uncertainty visible; do not claim the current heuristic feedback is the search's rationale.

The purpose is not to maximize Elo at any cost: the lab's final goal is a reproducible, explainable coach that supports the player's learning.
