# ChessGame

A domain-driven chess engine written in strict TypeScript, projected into both a React UI and a Three.js scene, designed as a technical showcase of layered architecture and product thinking.

Next.js application that pairs a TypeScript chess engine with a fully rendered Three.js board. The repository contains the domain logic, a modular 3D scene, and the UI layer that ties everything together.

## What Is This Project?
- A pure TypeScript chess engine with clean layering.
- On-demand game analysis for both colors: evaluation history, move quality, estimated accuracy and average centipawn loss. See [analysis methodology](docs/GAME-ANALYSIS.md).
- A deterministic rules core projected into both UI and 3D.
- A didactic codebase where game correctness is visible and testable.
- A reproducible playground using structured export/import (FEN/PGN-aware flow).

## Why This Project Matters
- Demonstrates why strong typing improves reliability in evolving software.
- Shows how OOP helps model business rules with clear boundaries and responsibilities.
- Proves that a deterministic engine can drive multiple presentations (2D UI + 3D scene) without duplicating logic.
- Balances product UX goals with engine correctness and testability.

## Learning Mode
- Request progressive pre-move hints, exact legal recommendations, same-depth alternatives and grounded explanations from the in-house engine. See [move coach](docs/MOVE-COACH.md).
- Understand what beginners can learn while playing and reading feedback.
- See how rules are enforced directly in domain classes and move objects.
- Follow where move legality, special rules, and results are implemented in code.

## Demo
https://isampedro98.github.io/ChessGame/

## Tech Stack
- Next.js 15 (App Router, `output: 'export'` for static hosting)
- React 19
- Strict TypeScript (`strict: true`, path aliases `@/*`)
- ESLint (flat config) with `next/core-web-vitals` + `next/typescript`
- Tailwind CSS v4 via `@tailwindcss/postcss`
- Three.js for the 3D scene

## Requirements
- Node.js 20+
- npm 10+

Install dependencies:
```bash
npm install
```

## Development
```bash
npm run dev
```
Visit http://localhost:3000 to explore the UI, play through moves, and see the synchronized 3D scene.

## Useful Scripts
```bash
npm run lint    # Run ESLint using the project configuration
npm run test    # Run Vitest suites
```

## Build & Static Export
- The project is configured for static export (`next.config.ts` sets `output: 'export'`).
- `npm run build` produces the site in `out/`, ready for any static host.
- When deployed to GitHub Pages, `basePath` is set automatically from `GITHUB_REPOSITORY`.

## Project Layout
```
chessgame/
  src/
    app/
      chess-ui/      Chess-specific view helpers (documented in README.md)
      components/    React components for board, panels, and scene wrapper
      hooks/         Stateful hooks that orchestrate the UI
      i18n/          Translation provider and locale dictionaries
    chess-scene/     Three.js scene builders for board, table, lights, pieces
    domain/
      chess/
        core/        Engine primitives: board, pieces, positions, moves
        pieces/      Concrete piece implementations
        moves/       Move classes built on the core contract
        factories/   Game bootstrapping helpers
```
Each folder contains its own README with additional context and extension points.

## Domain Model (Source of Truth)
- `Game` owns the authoritative state: `Board` + side to move + move history.
- `Board` stores `Piece` instances by `Position`; pieces carry id, team, type, and position.
- `Move` defines `from`/`to` plus `validate`, `execute`, and `revert`; history records the move and resolution (captures).
- UI (`app/`) and 3D scene (`chess-scene/`) are pure projections of `Game` state. No hidden state outside the domain.

## Visible Architecture
```text
Domain -> Engine -> UI

domain/chess        -> rules, legal moves, state transitions
app/hooks           -> orchestration and interaction flow
app/components      -> panels, controls, board UI
chess-scene         -> Three.js rendering/builders (projection only)
```

- Mutations are centralized in domain methods (`Game.executeMove`, `Game.undoLastMove`).
- Rendering layers consume domain state but do not own game rules.
- The domain and scene builders are covered by tests (`vitest` suites under `src/domain/chess/__tests__` and `src/chess-scene/__tests__`).

## Architectural Principles
- Domain is the single source of truth.
- UI is a projection layer.
- 3D scene never owns chess state.
- Prefer deterministic replay over implicit mutation.
- Strong typing and OOP boundaries over ad-hoc runtime branching.

## Server Actions Fit
- This app is configured as static export (`output: 'export'`) and deployed to GitHub Pages.
- For that reason, **Server Actions are not the right default for mutations here** (no persistent server runtime in this deployment model).
- Current mutation strategy is client-driven domain updates, keeping the chess engine deterministic and testable.
- If the project later moves to a server-backed architecture (accounts, shared matches, persistence), server actions or API routes can be introduced for those server-side concerns.

## Rules Coverage (Current)
- Piece-legal movement for all standard pieces.
- Self-check moves are filtered during move generation (UI and bot) and rejected in `Game.executeMove`.
- Special moves are implemented in `Game` (castling, en passant, promotion). Promotion defaults to a queen.
- Winner detection: checkmate, stalemate, insufficient material, and draw rules (threefold repetition, 50-move rule).

## Gameplay & Controls
- Interaction is in the 3D scene; the 2D board is a read-only mirror with highlights.
- 3D: click origin, then destination (2D/3D are derived from the same game state).
- Camera modes: Player (human POV), Studio (wide shot), Free (orbit controls).
- Info panel shows current turn, total moves, and an optional max-moves limit. You can:
  - Start a New Game
  - Export the current game as JSON
  - Import a game JSON to replay moves
  - Toggle Play vs Bot (training heuristic with move explanations; plays as Black by default)
- End-of-game: when checkmate or max-moves is reached, the app records a summary and shows a prompt with:
  - Start New Game
  - Rematch (swap colors)
  - Keep Viewing (no reset)

## Export/Import Format (Game)
Game export uses **schema version 2** (version 1 is still accepted on import).

**Version 2** – each move includes `fen` (FEN of the position *after* that move):

```
{
  "schemaVersion": 2,
  "moves": [
    { "pieceName": "pawn", "team": "white", "from": "E2", "to": "E4", "fen": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1" },
    { "pieceName": "pawn", "team": "black", "from": "E7", "to": "E5", "fen": "..." }
  ]
}
```

**Import** (all versions):
- **Legacy (schemaVersion 1 or missing):** Board is computed by replaying moves; `pieceId` and `row/column` objects are still accepted.
- **Version 2:** Same replay-based import; `fen` in the JSON is for reproducibility/validation (e.g. external tools). Only JSON with schema version **strictly less than** the current app version is treated as legacy; v2 is the current format.
- If `type` is missing, the move is treated as a standard move.
- If `pieceId` is not present, the importer infers the piece on the `from` square.

## Stats (localStorage)
Stats are stored under `chess.stats` as:

```
{
  "schemaVersion": 1,
  "totalGames": 12,
  "winsWhite": 6,
  "winsBlack": 4,
  "games": [
    {
      "id": "game-1712345678",
      "moves": 34,
      "capturedWhite": 5,
      "capturedBlack": 7,
      "winner": "WHITE" | "BLACK" | null,
      "startedAt": "2025-03-01T10:20:30.000Z",
      "endedAt": "2025-03-01T10:35:01.000Z",
      "pgn": "[Event \"?\"] ... 1. e4 e5 ..."
    }
  ]
}
```

- Export/Import stats from the UI.
- Each finished game can store **PGN** (Standard Algebraic Notation); in the Stats panel you can **Copy PGN** or **Show PGN** per game.
- Schema versioning is in place for future migrations.

## Optional Wood Textures (Board)
- The board supports PBR wood maps. Place textures in `public/textures/` with these names to enable them:
  - `wood_oak_light.jpg`, `wood_oak_light_normal.jpg`, `wood_oak_light_rough.jpg`
  - `wood_walnut_dark.jpg`, `wood_walnut_dark_normal.jpg`, `wood_walnut_dark_rough.jpg`
- If textures are missing, solid-color fallbacks are used.

## Three.js Notes
- ACES Filmic tone mapping is enabled; legacy lights disabled for more physical results.
- Materials for pieces emulate painted-ebony and boxwood; the board uses a satin wood finish.
- Board squares are batched via `InstancedMesh` (light/dark) to reduce draw calls.
- Piece movement uses short tweens to mirror the latest move history.

## Testing Strategy
- Current: Vitest runner with per-piece unit tests, a perft position suite, special-move coverage, and chess-scene smoke tests (`src/chess-scene/__tests__/builders.test.ts`).
- Planned: extend legality coverage (check, self-check edge cases) plus lightweight scene builder snapshots.

## Versioning
Current version: **0.6.2** (2026-03-01). See `CHANGELOG.md` for details (Changes / Done / Ongoing / TODO per release).

## Status and Roadmap
| Area | Done | In progress | Planned |
| --- | --- | --- | --- |
| Engine rules | core piece movement, captures, self-check enforcement, check/checkmate detection, special moves, threefold repetition, 50-move rule | perft diagnostics | load from FEN (optional) |
| Export/Import | JSON v2 with FEN per move; legacy v1 accepted on import; PGN per game in stats | - | PGN import (parser) |
| Bot | training heuristic bot with move feedback | evaluation tuning | minimax depth 2/3 |
| 3D scene | board + pieces + materials + lighting, move tweens, instanced board squares, check/checkmate markers | raycast selection | InstancedMesh / mergeGeometries for pieces |
| UI/UX | export/import, stats, i18n, collapsible Stats/History, Rules panel placement, split Game Status and Game Actions | settings panel | keyboard shortcuts, mobile polish |
| Testing | Vitest runner, scene builder smoke tests, per-piece tests, special-move tests, legal-edge-case tests | perft diagnostics depth expansion | perft benchmarks |

## CI/CD (GitHub Actions)
A single workflow handles lint, build, and deploy to GitHub Pages.

- Triggers: on `push` to `main` and manual runs via `workflow_dispatch`.
- Steps: `checkout` -> `setup-node@20` (npm cache) -> restore `.next` cache -> `npm ci` -> `npm run lint` -> `npm run test` -> `npm run build` -> `configure-pages` -> `upload-pages-artifact` (from `chessgame/out`) -> `deploy-pages`.
- Concurrency: prevents overlapping deployments (`cancel-in-progress: true`).
- Permissions: `pages: write` and `id-token: write` to publish to Pages.

How to enable:
- In GitHub, go to `Settings > Pages` and set `Source: GitHub Actions`.
- Ensure default branch is `main`; no secrets are needed (static build).

Workflow location: `.github/workflows/nextjs.yml`.

### Note on `npm ci` and the lockfile
- The pipeline uses `npm ci` for reproducible installs. If you add dependencies or devDependencies, run `npm install` locally and commit the updated `package-lock.json`.
- If `package.json` changes but the lockfile does not, `npm ci` will fail with an `EUSAGE` error and messages like "Missing ... from lock file".

## Standards and Conventions
- Layered architecture and separation of concerns:
  - `domain/`: the chess engine (pure classes, no UI/Three.js dependencies).
  - `chess-scene/`: pure functions to build geometries, materials, and lights.
  - `app/`: UI orchestration (React components, hooks, i18n, view helpers).
- Strict TypeScript:
  - `tsconfig.json` with `strict: true`, `moduleResolution: bundler`, and alias `@/* -> src/*`.
  - Grouped exports with barrel files (`index.ts`) in `domain/chess` and `chess-scene`.
- Code style:
  - ESLint flat config (`eslint.config.mjs`) based on `next/core-web-vitals` + `next/typescript`.
  - Naming conventions: components in PascalCase (`BoardGrid.tsx`), utilities in camelCase.
  - Prefer pure functions and immutable data for builders (especially in `chess-scene`).
- App Router and client components:
  - UI files using state/effects start with `'use client'`.
  - Hooks encapsulate state and effects (for example `useChessUI`).
- Styles:
  - Tailwind CSS v4 via PostCSS plugin; `globals.css` declares theme tokens with `@theme inline`.
- i18n:
  - `TranslationProvider` with static dictionaries (`en`, `es`). Keys centralised in `translations.ts`.
- Accessibility:
  - ARIA labels on board squares and visible focus for interactions.

## Contributing
Contributions are welcome. If you open an issue or PR, include context, expected behavior, and tests when domain logic changes.

Suggested issue labels:
- good first issue
- architecture discussion
- engine correctness
- ui polish

See [CONTRIBUTING.md](CONTRIBUTING.md) for scope, coding standards, and PR checklist.

## References and Credits
- Inspiration for Three.js piece modeling: https://github.com/Sushant-Coder-01/chess3d
  - Similar techniques are used here (lathe profiles, composite groups, crowns/merlons) adapted to this project's style.

## License
- MIT

## Notes
- 3D rendering:
  - The canvas mounts in `ChessScene.tsx` and consumes builders from `@/chess-scene`.
  - Canvas size syncs on `resize`; the render loop is properly cleaned up.
- Domain <-> scene sync:
  - The UI derives `scenePieces` from game state (see `useChessUI`).
  - Selection and allowed destinations are memoised to avoid extra renders.
- Static export and GitHub Pages:
  - `basePath` derives from `GITHUB_REPOSITORY`, useful for user/gh-pages repos.
- Import aliases:
  - Use `@/` instead of deep relative paths (configured in `tsconfig.json`).
