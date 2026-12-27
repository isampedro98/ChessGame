# ChessGame Lab — inventory of engine algorithms

Code-reviewed on 2026-12-27; current engine (0.9.2-alpha.1 package). This is an in-house classical deterministic search engine with optional noise in weaker presets, not a trained neural network. The domain is the only legality authority.

## Implemented

| Algorithm / technique | Where | Why |
|---|---|---|
| Directional traversal and displacement rules | [SlidingPiece](../chessgame/src/domain/chess/pieces/SlidingPiece.ts), individual piece classes | Enumerate pseudo-legal moves; sliding pieces stop at blockers, pawns and knight/king use specialized rules. |
| Legal move generation by simulation | [Game](../chessgame/src/domain/chess/Game.ts) | Add castling, legal en passant and four promotions; clone board for each candidate and reject self-check/king capture. Canonical validation also runs on execution. |
| Make/undo and state stack | Game.ts | Simulate alternatives and restore board, turn, castling, en passant, clocks and repetition history. |
| Terminal result detection | Game.ts | Checkmate precedes stalemate and casual draw detection (threefold/50-move automatically accepted, common insufficient-material cases). Tournament claim/automatic draw distinction remains CORE-01. |
| 64-bit incremental Zobrist hashing (SplitMix64 keys, XOR) | [zobrist.ts](../chessgame/src/domain/chess/zobrist.ts), Game.ts | Identify placement, side, castling and legally available en passant without recomputing the piece hash from scratch. Exact canonical position within hash buckets prevents hash collisions from adjudicating false repetitions. Clocks intentionally excluded from repetition identity. |
| Static evaluation | [evaluation.ts](../chessgame/src/domain/chess-ai/evaluation.ts) | Score approximate material in centipawns (P=100, N=320, B=330, R=500, Q=900); positional mode adds Manhattan-style centrality, advancement, king/endgame activity or safety proxies, bishops pair, doubled/isolated pawns. Positive for White. Not exhaustive mobility, attack maps or neural evaluation. |
| Negamax (zero-sum Minimax) | [search.ts](../chessgame/src/domain/chess-ai/search.ts) | Explore legal alternatives, assuming the other side selects its strongest reply within the searched tree. Negate opponent score recursively to use one maximization routine. |
| Alpha-beta pruning | search.ts | Maintain alpha/beta bounds and skip branches that cannot affect the best score at this search depth. Move ordering matters; pruning does not itself make evaluation more accurate. |
| Move ordering (capture/promotion priority, previous iteration best at root) | search.ts | Favor promising moves early to improve pruning; capture priority resembles MVV-LVA (10 × victim value minus attacker value), with promotion bonus and deterministic tie-break. |
| Iterative deepening with time/node/depth caps | search.ts, [levels.ts](../chessgame/src/domain/chess-ai/levels.ts) | Try depth 1, 2, ...; retain the latest fully completed iteration; legal fallback if none finishes. Cooperative time limit, not a hard realtime guarantee. |
| Mate-distance scores | search.ts | Give mate a score around ±100000, prefer faster winning mates and delay losing mates; draw scores zero. |
| Heuristic training feedback and fallback | [training.ts](../chessgame/src/app/chess-ui/training.ts) | Compare one-move scores, material, center, development, castle, early queen, king/pawn activity and attacked-piece penalties. Explanations are heuristic and separate from the actual deeper search; not yet a pre-move coach. |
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

## Proposed next steps — not implemented

### AI-01: Quiescence Search (tactical reliability)
The current depth-zero leaf uses static evaluation immediately; a capture or forced reply can occur just beyond that horizon. Extend depth-zero search with bounded tactical continuation (legal captures, promotions; mandatory all legal evasions if in check). Stand pat is only valid when not in check. Retain terminal handling, mate-distance convention, full budget accounting, max tactical depth, and make/undo in finally. If the search cannot finish within bounds, preserve the last completed iteration; do not report an unresolved check as a quiet score. Do not indiscriminately expand all checking moves.

Regression: recapture chains, poisoned captures, en passant, promotions, check evasions including quiet evasions, mates/stalemates, budget aborts and exact state restoration. Compare tactical accuracy, nodes, completed depth and response time with baseline; no guaranteed performance win.

### AI-02: Transposition Table (search reuse)
Different move orders may lead to identical positions (e.g. Nf3/Nc3 development with the same opponent replies in opposite order, when rights and state also agree). Save previously searched results and reuse only when search semantics and depth justify it. Use Zobrist as index, not as sole semantic proof or security signature.

Entry: verified position/context, remaining depth, score, bound type EXACT/LOWER/UPPER, canonical best move intent and age/generation. An adequately deep exact score may be returned; a valid lower/upper bound can tighten the window or cause a cutoff. Otherwise use a legal stored move for ordering. Normalize mate-distance on store/probe. Distinguish regular/quiescence searches and evaluation configurations; never publish incomplete/aborted subtree scores as exact. Bound memory and design replacement/eviction.

Repetition depends on path: same board and even same current repetition count do not prove that all future draw outcomes agree. Halfmove clock, full relevant repetition history/context, and draw policy must be considered; conservative first implementation can restrict reuse to safe contexts or use uncertain entries for ordering only. Check collision identity before using bounds. Test cached vs uncached results (including equal-score choices), repetition/50-move cases, mate normalization, memory bounds and abort/undo integrity. Measure hit rates, node savings and elapsed latency rather than assuming BigInt/hash overhead is free.

### Subsequent work
- AI-03: profile move generation and clone/revalidation/terminal checks before optimizing hot paths; protect perft and state parity.
- AI-04/05: broaden seeded calibration and independent reference; adjust levels only based on evidence.
- TRAIN-01: implement ranked legal candidates and principal variations (not yet returned by searchBestMove), then derive faithful reasons from actual evaluated features and tactical lines, with progressive hints. Keep evaluation depth/budget/uncertainty visible; do not claim the current heuristic feedback is the search's rationale.

The purpose is not to maximize Elo at any cost: the lab's final goal is a reproducible, explainable coach that supports the player's learning.
