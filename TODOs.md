# ChessGame — TODOs and release roadmap

Single active backlog, consolidated on 2026-12-26. See [IMPROVEMENTS.md](IMPROVEMENTS.md) for the original detailed specifications and [CHANGELOG.md](CHANGELOG.md) for completed work. Milestone numbers are planning targets; the current functional baseline is 1.0.0; the historical milestones below are planning labels. Keep the current static GitHub Pages deployment and in-house chess engine unless a separate architecture decision changes them.

Check items only after implementation and relevant verification. Priorities within each milestone may change based on measured results.

## Current sprint — engine calibration and explainable training

AI-04b, AI-05 and the initial TRAIN-01 coach are complete at the lab scope:

| ID | Next-sprint objective |
| --- | --- |
| AI-04b | Completed: 144-game post-optimization replay/holdout, cap sensitivity and timed host probes. Physical-device latency remains under PERF-05; no formal rating. |
| AI-05 | Completed: Stockfish 19 independent offline comparison, 58 legal-move sets and 216 decisions. |
| TRAIN-01 | Completed: progressive opt-in coach, full-window same-depth legal alternatives, grounded facts and one searched reply when available. See [MOVE-COACH](docs/MOVE-COACH.md). |

Other roadmap items retain their existing status; no release or version bump is implied.

## 0.9.1 — 2D interaction and personalisation (included in 0.9.2-alpha.1)

- [x] UI-01: Original, scalable vector piece set covering all six types and both colours; replace platform-dependent Unicode glyphs. Check recognisability and contrast at phone sizes.
- [x] UI-02: Pointer drag-and-drop for mouse and touch alongside existing click/tap and keyboard interaction. Validate every completed move through the same domain move-intent path; handle cancelled/illegal drops, flipped boards, promotion and bot turns.
- [x] UI-03: Smooth move/capture/promotion animations, with configurable speeds and reduced-motion support.
- [x] UI-04: Optional original sound effects (move, capture, check, result); mute and volume settings, no autoplay music.
- [x] UI-05: Board/piece themes and a settings panel; persist validated preferences and preserve accessibility. Three board palettes, three piece colorways and versioned UI preferences.
- [x] UI-06: Choose human side versus AI (white, black, random); retain rematch and safe worker cancellation (original improvement #16).
- [x] UI-07: Automated browser regression tests for the above, including touch, keyboard, flip, import, undo and invalid moves. Reproducible optional Chromium desktop/emulated mobile suite in `chessgame/scripts/ui_smoke.py`; default CI integration and physical/cross-browser testing remain under ENG-01/PERF-04.

## 0.9.2 — 3D visual redesign (complete at milestone scope)

- [x] GFX-01: Rework original piece geometry, silhouettes, proportional scale and board/table assets; maintain correct square mapping. Six procedural models with dimension/buffer/triangle tests, exact 64-square mapping and board/table alignment; full scene/device validation remains GFX-04.
- [x] GFX-02: Improve materials, textures, lighting, shadows and camera framing. Original deterministic procedural grain, tuned physical materials, one shadow pass, aspect-aware camera fitting and resource cleanup; real-device validation remains GFX-04.
- [x] GFX-03: Shared 2D/3D result card with in-scene overlay, new game, rematch and keep viewing; reopen result without replay or duplicate statistics. Chromium software-rendered desktop/mobile-viewport result regression verified; real-device scene validation remains GFX-04.
- [x] GFX-04: Automated 3D regression and owner-reported successful 3D gameplay on a physical phone (2026-12-27); fixed decorative hit interception and piece/camera state during transitions. Accepted for this milestone, not a measured FPS or multi-device claim. Detailed device matrix and profiling remain PERF-01/PERF-04/PERF-05; see [validation](docs/3D-VALIDATION.md).

## 0.9.3 — Graphics performance, options and compatibility

- [ ] PERF-01: Profile frame times, draw calls, GPU memory and CPU usage on representative desktop/mobile devices; define reproducible baselines before claiming improvements.
- [ ] PERF-02: Evaluate piece instancing/geometry merging and raycast throttling (original #11); implement only where measurements justify them, preserving correct picking.
- [ ] PERF-03: Low/medium/high (or auto) quality settings for shadows, lighting, resolution and effects; safe defaults and persisted preferences.
- [ ] PERF-04: Test resize/orientation, context loss/recovery, repeated 2D/3D switches, resource disposal and WebGL fallback; validate Chromium, Firefox, Safari and mobile devices.
- [ ] PERF-05: Preserve static export, lazy loading and idle render invalidation; measure initial load and AI responsiveness, including real mobile latency and tactical-cap fallback behavior.

## 0.9.4 — Training, analytics and game data

- [x] TRAIN-01: Explainable pre-move coach (capstone of the lab, original #17), implemented at initial lab scope: opt-in objective → piece → exact move/reason → up to three same-depth, full-window ranked candidates and one legal searched reply when depth permits. Cancelable worker, factual board/evaluator deltas, mate-aware mover perspective, no partial-depth scores, exact history and stale-hint rejection; preserves ordinary play and existing post-move feedback. Domain and mobile-viewport browser regressions passed; see [coach methodology](docs/MOVE-COACH.md). Full PV, independent real-game coaching-quality calibration and physical mobile latency remain future enhancements, not validated claims.
- [ ] TRAIN-02: Training presets (aggressive, solid, endgame), with explicit objectives and feedback; distinguish heuristics from verified search evaluation.
- [x] DATA-01: Versioned per-position evaluation history, advantage bar and evaluation-over-time chart; label score perspective, units, depth and mate scores; do not fabricate unavailable historical evaluations.
- [x] DATA-02: Move-quality/accuracy metrics with documented methodology, sample size and uncertainty; player progression, results and filtering. Do not conflate estimated accuracy with an official rating. Implemented color-based progression in a capped local archive; full reports are exportable (see docs/GAME-ANALYSIS.md).
- [ ] DATA-02b: Player-identity-aware longitudinal progression, comparable-depth aggregation and optional local retention/reopening of full analysis reports.
- [ ] DATA-03: Implement local skill rating (original #19) only after calibration; define provisional rating, scoring of completed games, K factor and idempotent persistence. Imported/abandoned/invalid games are unrated by default. Never claim FIDE/online Elo equivalence. Revisit old target-rating table and ambiguous move-count adjustment before implementation.
- [ ] DATA-04: History deletion with confirmation, export/backup option and safe storage updates (original #14).
- [ ] DATA-05: User-accessible, collapsible changelog (original #15).
- [ ] DATA-06: Versioned active-game persistence and recovery (initial FEN, move log, settings, session ID and validation), including reload/crash and migration tests.
- [ ] DATA-07: Review game navigation/replay and standards-compatible PGN import; existing SAN/PGN export and FEN/JSON import are already implemented.

## Parallel engineering backlog — correctness and search

- [ ] CORE-01: Separate claimable threefold/50-move draws from automatic fivefold/75-move draws; preserve checkmate precedence and explicitly distinguish casual and tournament modes. Add claim UI and rule-specific tests.
- [ ] CORE-02: Chess clocks/time controls, timeout adjudication and relevant insufficient-mating-material cases; test pause/resume and mode transitions.
- [ ] CORE-03: Broaden perft fixtures, randomized make/undo and FEN/Zobrist/repetition parity, differential legal-move checks against an independent reference; cover rare dead positions without false draws. Audit strict imported-FEN legality (including nonmoving king already in check); two historical calibration fixtures were corrected during AI-05.
- [x] AI-01: Quiescence search with bounded, legal tactical expansion, check evasions, terminal handling and horizon-effect fixtures.
- [x] AI-02: Repetition/halfmove-aware transposition table using existing deterministic Zobrist keys; include collision policy, mate-distance normalization, depth/bound metadata, memory bounds, and cached versus uncached search parity.
- [x] AI-03: Profile and optimize legal move generation and make/undo/search hot paths; numeric board keys, target-centric attacks, early terminal checks, matching-candidate validation and shared FEN placement. Fixed-work parity benchmark and deeper perft passed; see [performance report](docs/ENGINE-PERFORMANCE.md).
- [x] AI-04a: Expanded 72-game full-preset baseline, color-swapped/seeded across six positions, scores with unfinished bounds, position-cluster bootstrap, depth/nodes/latency/fallback telemetry and tactical probes. Expert/Advanced finished-score 64.3%; targeted tactical-cap static fallback regression implemented. No unsupported Elo or preset adjustment.
- [x] AI-04b: Full post-fallback optimized-engine replay plus independent holdout (144 games, 71 completed), cap sensitivity and 20 timed host probes. Experimental scope complete; insufficient for formal Elo. Physical-device latency remains PERF-05; do not tune presets or implement rated training without stronger evidence (DATA-03).
- [x] AI-05: Stockfish 19 offline reference; 58 complete legal-move sets matched, 216 decisions compared with equal forced-root node budgets and mate/CP distinction. See [reference report](docs/ENGINE-REFERENCE.md). No dependency or rating change.
- [ ] ENG-01: Extend application/worker/browser tests: stale replies, cancel, restart, persistence failures and archive compatibility; keep CI perft/lint/build gates. Integrate optional browser smoke into CI; add useful coverage thresholds and consider optional pre-commit formatting/lint (original #13).
- [ ] ENG-02: Continue dependency audits (full and production), investigate any new advisories, remove scoped PostCSS override once upstream resolves it and tests are green; keep Node/lockfile compatible. Audit scope is npm advisories, not a full security assessment.

See [engine algorithm inventory](docs/ENGINE-ALGORITHMS.md), [engine calibration](docs/ENGINE-CALIBRATION.md), [engine performance](docs/ENGINE-PERFORMANCE.md), [Stockfish reference](docs/ENGINE-REFERENCE.md), [AI ADR](docs/adr/0002-chess-ai-search.md), and [dependency audit](docs/DEPENDENCY-AUDIT.md) for evidence and current constraints.

## Multiplayer — separate architecture decision (original #21/#22)

- [ ] NET-01: Decide whether to pursue casual client-validated play with Firebase and static hosting, or server-authoritative play with runtime hosting. Assess authentication, costs, latency, privacy and abuse/security limits; do not assume a hosting migration.
- [ ] NET-02: If casual path approved: prototype Auth/Firestore, transactional turn locking, immutable move log, reconnect/replay and emulator rule tests; state soft-trust limitations.
- [ ] NET-03: If authoritative path approved: shared engine server validation, authoritative clocks, matchmaking, event log, reconnect, rate limits and load/security tests. Do not equate move validation with prevention of engine assistance.

## 1.0.0 — release and follow-up

- [x] RELEASE-01: Review backlog priorities and release scope, including the explainable pre-move coach as the final lab objective (TRAIN-01); document explicitly deferred features (multiplayer is optional, not an implicit release blocker).
- [ ] RELEASE-02: Deferred by the owner to a later sprint — integral audit of engine correctness, AI calibration, UI accessibility, browser/device compatibility, graphics performance, storage/recovery and dependency security.
- [ ] RELEASE-03: Verify clean install, lint, tests, static export, deployment and production smoke test; archive reproducible validation results; local evidence in [release scope](docs/RELEASE-1.0.0.md). Confirm deployment and production smoke separately.
- [ ] RELEASE-04: Cut a formal release only after approval/validation; align package.json, package-lock.json, changelogs, visible version and tag. Update documentation and release notes; track publication separately from the deferred audit.

## Completed baseline (not open work)

- [x] Canonical legal moves, king-capture prevention, FEN/undo and common draw fixes, perft and special-move regression tests.
- [x] SAN history/PGN export, versioned JSON game archives, session identity, idempotent statistics and abandoned-game distinction.
- [x] In-house alpha-beta/iterative deepening, isolated cancelable worker, five relative levels and persisted preference, Zobrist position hashing and exact repetition collision checks.
- [x] Initial tactical/paired calibration harness and extended endgame sample; expanded optimized-engine and independent reference studies complete; formal rating validation remains open (DATA-03).
- [x] Dependency remediation and CI audit gates; ongoing monitoring remains open (ENG-02).
- [x] Responsive board-first UI, playable 2D, flip, keyboard controls, legal/capture/last-move/check highlights, bilingual controls, tabbed history/training/stats/guide, lazy 3D with lifecycle cleanup.
- [x] 80 unit tests, lint and production static export; desktop/mobile Chromium smoke and mode continuity verified. Cross-browser and real-GPU validation remain open.
