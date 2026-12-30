# Changelog

All notable changes to this project will be documented in this file.

## [1.0.0] — 2026-12-30

### Release baseline
- First stable functional lab release: interactive 2D/3D, in-house AI, game analysis and progressive coach. Align the package, lockfile, UI version and current documentation.
- Fix strict TypeScript errors in calibration and reference tests; reject structurally invalid imported FEN positions (king count, back-rank pawns and nonmoving king in check). Preserve legal replay, special moves and existing data schemas.
- Comprehensive audit, stronger coaching calibration, physical-device performance and optional multiplayer remain future work. See [release scope](https://github.com/isampedro98/ChessGame/blob/main/docs/RELEASE-1.0.0.md).

### TRAIN-01
- Add on-demand progressive pre-move coaching: objective, piece, exact legal move, grounded immediate facts and up to three full-window same-depth alternatives with available opponent replies.
- Use a separate cancelable worker and validated full-history snapshots; discard stale and incomplete results without changing regular bot presets or post-move feedback.
- Explicitly distinguish mate scores, immediate evaluator changes and bounded search estimates. No graph ordering, external engine, dependency or release bump.

### DATA-01 / DATA-02
- Add on-demand White-relative position history, advantage visualization, mate-aware chart, and exportable versioned analysis reports.
- Compare played and best moves at the same completed search depth; classify moves and calculate estimated accuracy / ACPL for both colors with explicit coverage and exclusions.
- Add cancelable analysis worker, filters and versioned local summary archive for up to 100 completed reviewed sessions. Accuracy is not Elo. Full reports are exported on demand; no dependency or version bump.

### AI-04b / AI-05
- Recalibrate the optimized engine with 144 paired games (72 replay, 72 new holdout), 20 timed host probes and tactical-cap sensitivity. Preserve existing presets and report unfinished games separately.
- Add opt-in Stockfish 19 offline reference: exact legal-move parity on 58 positions and 216 root decisions with forced-root estimates, separately reporting mate and centipawn scores. Correct two historical illegal poisoned-rook FENs in active tests; preserve raw historical records with qualification.
- No runtime engine replacement, dependency, Elo claim or package version change. Real mobile latency and rigorous player rating remain open.

### AI-03 performance
- Profile the engine and replace string square keys with numeric keys, opponent pseudo-move generation with target-centric attacks, and full legal-set scans with first-legal/matching-candidate validation. Share FEN placement serialization with repetition identity.
- Fixed-work four-position search/perft benchmark preserves exact results and reports local median speedups; add deeper perft and legacy attack/legality oracle parity. Preserve canonical make/undo, special moves and clone isolation.
- No preset, dependency or version change. Kiwipete tactical-cap fallback remains a separate search-quality limitation.

### AI-04 calibration
- Expand calibration to 72 paired, seeded full-preset games across six positions, seven tactical/move-preference fixtures and 20 timed probes; separate unfinished games, cluster intervals, score bounds, depth, nodes, timing and fallback telemetry. Retain presets without Elo claims.
- On tactical-cap abort before completing any iteration, attempt a complete static one-ply fallback using remaining time/node budget. Report depth zero and no tactical score; distinguish static and ordered fallbacks. Add regression tests and focused replay.
- No dependency or package version change. Larger independent and full post-fix calibration remain open.

### AI-01 / AI-02
- Add bounded Quiescence Search with captures, promotions, all legal check evasions and shared node/time limits. Keep Novice intentionally greedy.
- Add a search-scoped, bounded Zobrist transposition table with exact-position verification, halfmove/reversible-history context, equal-depth bounds, mate-distance normalization and legal move ordering.
- Add diagnostics and deterministic cached/uncached parity, special-move, tactical-horizon, repetition and abort/undo regressions. No dependencies or version bump.

### 0.9.2 milestone acceptance
- Accept GFX-04 based on verified automated 3D regression and the owner's report of successful physical phone gameplay on 2026-12-27. Device specifications, FPS and comprehensive cross-device checks remain unmeasured.
- Document the current engine algorithms, evaluation, verification and proposed Quiescence Search / Transposition Table with implementation safeguards. No search code or package version changes.

### 3D interaction verification
- Resolve piece raycasts to canonical square metadata even while they animate; keep decorative markers out of picking and reject out-of-board hits.
- Reset free-camera damping before switching to a fixed preset, snap new/imported sessions to their position, honor system reduced-motion preferences and guard 3D picking during blocking dialogs/bot turns.
- Add real raycast tests and a Chromium software-WebGL interaction smoke: capture, undo, both fixed cameras, free orbit, castling, promotion, resize and 2D continuity. Add a reproducible physical-device checklist; GFX-04 remains open until hardware verification.
- No new dependencies, engine rule changes or version bump.

### shared result overlay
- Add one bilingual result panel, inline in 2D and overlaid on the 3D canvas, showing the recorded winner/draw, known checkmate or move-limit reason, and played moves.
- Provide new game, rematch (with color swap in training), and keep viewing; allow reopening the summary without changing the finished position or recording statistics again.
- Preserve keyboard focus when the result actions disappear, free-scene viewing and the existing session/engine guards. Add a Chromium desktop/mobile-viewport result regression. No new dependencies or formal version bump.

## [0.9.2-alpha.1] — 2026-12-26
### 3D appearance
- Add original deterministic tileable wood grain to squares, frame and table; tune satin boxwood and ebony physical materials without external textures or dependencies.
- Use a warm shadow-casting key, cool back/fill, hemisphere light, ACES exposure and a local PMREM environment; use one 2048px soft shadow map covering the board.
- Fit fixed player and studio camera presets to board and piece bounds on initialization, turn changes and resize; preserve free orbit and square picking.
- Dispose shared texture maps and the shadow render target with the scene. Add material, shadow-frustum and multi-aspect camera regression tests.
- Set package and lockfile version to 0.9.2-alpha.1 (includes prior unreleased engine, 2D and geometry increments). GFX-03 and GFX-04, including real-device validation, remain open.

### 0.9.2 geometry increment
- Rebuild all six original 3D pieces with consistent turned bases, explicit square-relative dimensions, a carved knight, notched bishop, hollow crenellated rook, sculpted queen crown and king cross.
- Refine board and table with layered beveled solids; retain 64 instanced squares, their sizes, colors, picking indices and exact placement.
- Test the actual model factories for dimensions, finite buffers, shadow flags, triangle budgets and independent geometry ownership; verify all 64 instance mappings and board/table bounds.
- Preserve existing lighting, materials, camera presets, animation, domain rules and dependencies. Full in-game visual/physical hardware verification remains GFX-04; no formal version bump.

### 0.9.1 interaction and settings
- Add pointer drag-and-drop for mouse and touch, with a movement threshold, legal destination markers, cancellation and canonical move intents. Retain tap/click and keyboard controls.
- Animate verified 2D moves (including castling), captured pieces and promotion; support off/fast/normal/slow and reduced-motion preferences.
- Add a bilingual settings dialog with three board palettes and three piece colorways, persisted animation speed, optional short original non-musical sound effects (off by default) and volume.
- Choose White, Black or random before enabling AI training; automatically orient the 2D board, retain rematch color swap and cancel obsolete workers. Do not undo the bot's opening move in isolation.
- Add pure preference/transition tests and an optional reproducible Chromium desktop/touch smoke suite. Increase two deterministic perft/calibration test timeouts for slow hosts; assertions and search limits unchanged.
- No new npm dependencies, storage changes to game data, engine rule changes, or formal version bump.

### 0.9.1 2D visual increment
- Replace Unicode board pieces with six original SVG silhouettes in two team colors; reuse the artwork in promotion and branding.
- Add three 2D board palettes (olive, classic blue-gray, wood-toned) and a localized selector with validated local preference storage and safe fallback.
- Preserve square coordinates, keyboard and pointer interaction, game/session state and existing 3D models. No new dependencies or formal version bump.

### 0.9.0 UI candidate
- Consolidate remaining work and graphical roadmap in [TODOs.md](TODOs.md); preserve original improvement specifications.
- Replace the development-oriented layout with a responsive chess workspace and shared charcoal/olive design tokens.
- Make the 2D board playable via click/touch and keyboard, with orientation toggle, legal/capture indicators, last move and check highlights.
- Keep the 3D board and cameras as an optional view of the same session; lazy load WebGL, render only as needed, release resources on view changes and fall back to 2D if initialization fails.
- Group game controls, SAN move history, local statistics and guide in keyboard-accessible tabs; keep new game and undo near the board.
- Translate user-facing controls, native import/promotion dialogs and result messages in English and Spanish; remove external typeface requests.
- Correct display-only board color parity (a1 dark). No changes to the chess rules, AI search, or archive schema.

### engine identity and calibration
- Add deterministic incremental 64-bit Zobrist position hashing across ordinary moves, captures, castling, en passant and all promotions; restore on undo.
- Index repetition counts by hash with exact FEN-position collision checks; normalize en passant to legal captures only.
- Add tactical and paired calibration profiles with per-side completed depth, node counts, seeds and explicit unfinished outcomes.
- Remediate npm audit findings: patched Next 15, updated Vitest/Vite and Tailwind, scoped PostCSS override; move CI to Node 24 and gate on high/critical advisories.

### 0.8.0 AI candidate
- Add in-house iterative-deepening minimax/negamax with alpha-beta pruning, move ordering, mate-distance and positional evaluation.
- Run AI search in a cancelable Web Worker with time/node/depth budgets and lightweight fallback.
- Add five relative difficulty presets and persist the chosen level; expose search depth, nodes and elapsed time.
- Preserve FEN and move history across the worker boundary, validate all returned intents and reject stale work.
- Add tactical, resource-budget and calibration regression tests. Relative strength remains uncalibrated; no Elo claims.

### 0.7.0 architecture candidate
- Extract gameplay session, training feedback, archive handling and local statistics from the Next.js page into focused hooks.
- Introduce pure application modules for archives, termination and idempotent statistics, and an injectable browser storage adapter.
- Game archive validation is atomic; v3 replay validates every position, while legal legacy archives remain readable.
- Preserve completed sessions after dismissing their summary, distinguish abandoned sessions and move-limit draws, and clear stale selection on game replacement.
- Add application and storage regression tests. Frontend layout and public hosting remain unchanged.

### 0.6.3 candidate
- Validate move intents against legal moves; disallow king captures and generate all promotion targets.
- Preserve the six FEN fields, castling rights, en passant and repetition history across moves and undo.
- Correct the 50-move threshold (100 plies), count the initial position, and give checkmate precedence.
- Correct common insufficient-material false positives.
- Replay SAN/PGN from the original FEN with correct move numbers and result markers.
- Game JSON schema 3 carries the starting FEN; legacy schema 1/2 move replay remains supported for legal moves.
- Add regression and perft tests, develop/PR CI, and repository agent conventions.
- Casual mode still automatically accepts claimable draws. Tournament draw claims and clocks remain future work.

## [0.6.2] - 2026-03-01
### Changes
- Move history now renders SAN notation (human-readable) instead of raw coordinate descriptions.
- Added shared SAN generation in domain via `gameToSANMoves` and reused it in both History and PGN export paths.
- Added dedicated SAN/PGN tests (`src/domain/chess/__tests__/pgn.test.ts`) and LAN-like fallback notation when replay reconstruction fails.
- Fixed Domain board coordinate alignment so rank labels (1-8) map correctly to board rows.
- Updated max-moves selector UX: explicit `50 (professional max)`, reordered options, and removed `100`.
- Expanded project docs: strategic README framing, Architectural Principles, Contributing guide, and roadmap specs for local rating, bot levels, and multiplayer paths.

### Done
- Improvement #10 completed (Move list quality with SAN history notation).
- Domain board coordinate labels now stay visually aligned with the grid.

### Ongoing
- 3D performance pass (piece instancing / raycast throttling).

### TODO
- Engine hints while playing (candidate moves + lightweight decision tree).

## [0.6.1] - 2026-02-28
### Changes
- Refined UI layout by splitting `Game Status` and `Game Actions` into separate panels.
- Moved `Rules for Beginners` to the left column above Stats for better board readability.
- Added a dedicated `GameStatusPanel` above the Three.js scene (turn, moves, max-moves, state chip).
- Grouped game actions logically (Flow / Training / Data).
- Updated CI cache key to include `package.json` so app-version badge updates are not stale after release bumps.

### Done
- Training UX layout restructuring is now clearer and easier to scan.
- Beginner rules are now placed where they support board reading and learning flow.

### Ongoing
- Move list quality upgrades (SAN/LAN clarity in History panel).

### TODO
- Engine hints while playing (candidate moves + lightweight decision tree).

## [0.6.0] - 2026-02-28
### Changes
- Added Training UX backstep in UI with `Undo`, wired to `undoLastMove()`.
- In bot-training mode, undo can step back through bot reply and player move to restore trainee turn.
- Added check/checkmate visual highlights on 2D board and 3D scene markers.
- Added collapsible controls for Stats and Move History panels.

### Done
- Improvement #9 completed (Training UX).

### Ongoing
- Move list quality upgrades (SAN/LAN clarity in History panel).

### TODO
- Engine hints while playing (candidate moves + lightweight decision tree).

## [0.5.5] - 2026-02-28
### Changes
- Added a dedicated legal-edge-case test suite covering pins, double-check, en passant timing/self-check, and castling after king/rook movement.
- Hardened promotion rules: engine now rejects promotion to pawn/king, with explicit invalid-promotion tests.
- Added a collapsible beginner Rules panel with practical guidance and a direct FIDE rules link.
- Made Stats and Move History panels collapsible.
- Expanded i18n entries for new panel/toggle labels.

### Done
- Improvement #5 completed (legal move edge cases).
- Improvement #7 completed (promotion enforcement + tests).
- Improvement #8 completed (rules panel for beginners).

### Ongoing
- Training UX improvements (undo/backstep and visual check/checkmate cues).

### TODO
- Add lightweight engine hints (candidate moves + mini decision tree guidance).

## [0.5.4] - 2026-02-28
### Changes
- Game export/import: new schema version 2 with FEN per move (position after each move).
- Import still accepts legacy JSON (schemaVersion &lt; 2): board is computed by replaying moves; FEN in v2 is for reproducibility/validation.
- PGN for scoreboard: each finished game stores PGN; Stats panel shows “Copy PGN” and “Show PGN” per game.
- Domain: `Game.toFEN()`, `Game.getHalfMoveClock()`, `Game.getFullMoveNumber()`, `Game.isKingInCheck()`; new `pgn.ts` (moveToSAN, gameToPGN, buildMoveForBoard).

### Done
- FEN (Forsyth–Edwards Notation) for current position and per-move in export.
- PGN (Standard Algebraic Notation) generated and stored per game; visible and copyable in Stats.

### Ongoing
- Optional: load game from FEN (currently import replays moves only).

## [0.5.3] - 2026-02-28
### Changes
- Fixed duplicate match-history entries when a game ends by persisting results only once per game.
- Improved end-of-game rematch prompt buttons (`type="button"`, focus ring, spacing, wrap, z-index).
- Added `npm run test` to CI workflow (`.github/workflows/nextjs.yml`).

### Done
- End-of-game summaries no longer duplicate in saved stats/history.
- Rematch prompt actions are more robust and accessible.
- CI now validates lint, tests, and build.

### Ongoing
- Expand draw rules (threefold repetition, 50-move rule).

### TODO
- Add option to clear persisted match history from the UI.

## [0.5.2] - 2026-01-29
### Changes
- Removed king-capture fallback from game result detection.

### Done
- Missing-king scenarios no longer award a winner.

### Ongoing
- Expand draw rules (threefold repetition, 50-move rule).

### TODO
- Promote perft suite into CI gating once stabilized.

## [0.5.1] - 2026-01-29
### Changes
- Added stalemate and insufficient-material draws.

### Done
- Draw detection now returns a proper game result (win/loss/draw).

### Ongoing
- Expand draw rules (threefold repetition, 50-move rule).

### TODO
- Remove king-capture fallback or restrict it to debug mode.

## [0.5.0] - 2026-01-29
### Changes
- Added perft position suite to validate move generation.

### Done
- Perft baselines for starting position plus castling/en-passant cases.

### Ongoing
- Expand perft coverage with additional positions and depths.

### TODO
- Promote perft suite into CI gating once stabilized.

## [0.4.0] - 2026-01-27
### Changes
- Train vs AI uses a deterministic state-machine evaluator (no generative AI).
- Bot now plays its own moves and provides move feedback for both sides.
- Added promotion choice UI and synced 3D updates for promoted pieces.
- Added camera presets (Player/Studio) plus a free-orbit mode.
- Added unit tests per piece (pawn, knight, bishop, rook, queen, king).

### Done
- Training feedback surfaced in the info panel.
- Bot move selection based on heuristic scoring.
- Promotion selection and 3D promotion sync.
- Camera preset toggle in the 3D scene panel.
- Piece-level unit test coverage.

### Ongoing
- Strength tuning and reason coverage improvements.

### TODO
- Training presets (aggressive, solid, endgame).

## [0.2.0] - 2026-01-26
### Changes
- Added special moves (castling, en passant, promotion) and enforced self-check rejection in `Game.executeMove`.
- Extended move export/import for special moves.
- Added 3D piece tweens synced to move updates and instanced board squares for fewer draw calls.
- Added Vitest runner with domain special-move tests.

### Done
- Special-move legality for standard chess.
- 3D move tweens synced with domain history.
- Instanced board squares (2 meshes).

### Ongoing
- Piece-level instancing/merge pass (pawns and repeated meshes).

### TODO
- FEN/PGN import/export.
- Bot evaluation upgrades (minimax).
- UI settings panel and animation speed control.

## [0.1.0] - 2025-10-20
### Changes
- Initial public version with layered architecture (domain / chess-scene / app).
- Static export + GitHub Pages pipeline.
- Basic engine rules + UI/3D sync + stats/export/import.
