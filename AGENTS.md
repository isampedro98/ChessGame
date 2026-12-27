# ChessGame development conventions

## Workflow
- Develop and review changes on `develop` or a feature branch; keep `main` deployable.
- Run `npm ci --include=optional`, `npm run lint`, `npm test`, and `npm run build` from `chessgame/` before merging.
- Add regression tests for every domain bug. Maintain perft counts and exact FEN round-trips, including undo.
- Keep [TODOs.md](TODOs.md) as the active backlog and CHANGELOG and IMPROVEMENTS aligned with tested behavior; never mark a task complete merely because code exists.
- Update package.json and package-lock.json together when cutting a release. Do not release from an unverified build.

## Architecture
- The TypeScript domain is the source of truth. Do not import React, browser APIs, storage or Three.js into it.
- Validate move intents in the domain and execute canonical legal moves; UI restrictions are not validation.
- Preserve all position state: turn, castling rights, en passant, half/full move counters and repetition history.
- Keep SAN/PGN and FEN serialization independent of the UI. Never use a hard-coded starting board for replay.
- Separate session, persistence and AI responsibilities from presentation; prefer incremental refactoring with tests over rewrites.
- Rendering must not change chess coordinates or rules; board orientation is purely presentation.
- Keep static export compatible with GitHub Pages. Any hosting/runtime migration requires an explicit decision.
- Keep the in-house engine; external engines may be independent test/calibration references.
- Distinguish local training rating from official ratings and casual draw behavior from tournament rules.

## Application boundaries
- `src/application/chess/`: game serialization, session termination and statistics. Pure TypeScript; no React or direct browser access.
- `src/infrastructure/storage/`: browser storage and downloads; inject the storage port in tests.
- `src/app/hooks/`: React orchestration; hold session identity and translate user interactions into application operations.
- `src/app/page.tsx`: compose the interface, no parsing of archive formats or direct localStorage access.
- Preserve existing storage keys and migrate/validate schemas explicitly. Do not overwrite unknown or malformed persisted data.

## AI search
- `src/domain/chess-ai/`: pure evaluation, move intents, bounded search and calibration. Do not bypass domain legality or leave simulated moves applied.
- `src/infrastructure/chess-ai/`: worker protocol and worker entry point. Pass full initial position and history; cancel obsolete work and validate replies.
- Difficulty labels are relative until sufficiently calibrated; never claim an official Elo. Record seed, positions, limits and unfinished results in calibration reports.
- Zobrist position identity omits clocks and normalizes legal en passant. Repetition must retain exact equality checks. The transposition table must preserve halfmove clock, repetition context and mate-distance scoring; hash equality alone is insufficient. Keep cached/uncached parity tests and bounded quiescence, including all legal check evasions, on changes to search.

## Dependency hygiene
- Use Node 24 for CI parity. Check both `npm audit` and `npm audit --omit=dev`; never use a blind forced fix.
- Document remaining advisories and dependency overrides; CI fails for high or critical findings. Revalidate npm ci, lint, tests and static export after dependency changes.

## UI design
- Use shared `cg-*` controls and semantic color tokens in `src/app/globals.css`; preserve readable contrast, keyboard focus and touch targets.
- The 2D and 3D views share the same `useGameSession.handlePickSquare` and canonical domain rules. Flip only changes presentation order; a1 is dark. WebGL is optional and must not gate basic play.
- Keep user-facing strings in both English and Spanish; avoid developer-facing filler in the game view. New game, undo, result and promotion must remain accessible independently of sidebar tabs.
- Avoid unnecessary WebGL renders while idle; release scene resources when leaving the 3D view. Do not add dependencies or request missing texture assets just for cosmetic changes.
- 2D pointer gestures and animations are presentation only; keep explicit origin/destination routed through session and domain legality. Do not block legal moves on visual animation; support reduced motion and keyboard/touch alternatives.
- Keep appearance preferences versioned and separate from game archives. Sounds are off by default, non-musical and unlocked only by user gesture. Run the optional `chessgame/scripts/ui_smoke.py` against a static export for interaction changes.
