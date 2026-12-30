# ChessGame

**Version 1.0.0** — a browser-based chess game and educational engine laboratory, written in TypeScript.

[Play ChessGame](https://isampedro98.github.io/ChessGame/) · [Changelog](CHANGELOG.md) · [Roadmap](TODOs.md) · [Release scope and validation](docs/RELEASE-1.0.0.md)

## What you can do

- Play local two-player chess or against the built-in engine at five relative difficulty levels. Choose White, Black or a random side.
- Switch between interactive 2D and 3D boards without resetting the game. Use mouse, touch or keyboard in 2D; flip the board, select themes, adjust animations and optionally enable sound effects.
- Request progressive pre-move coaching: objective, piece, exact move, reasons and up to three same-depth alternatives. Suggestions are optional and never execute a move. See [coach methodology](docs/MOVE-COACH.md).
- Analyze both sides after playing (or on demand during a game): evaluation history, advantage chart, estimated move quality, accuracy and average centipawn loss. See [analysis methodology](docs/GAME-ANALYSIS.md).
- Import FEN positions and versioned game JSON, export game JSON, copy PGN from recorded games, and export statistics and game-analysis reports.
- Review local game statistics and recorded analysis summaries. Data is stored in the browser; no account or server is needed.

The coach and analysis are bounded search estimates, not guarantees of optimal play. Difficulty labels, estimated accuracy and centipawn loss are **not official Elo ratings**. Threefold repetition and the fifty-move rule are automatically adjudicated under the current casual rules; tournament claim rules, clocks and online multiplayer are outside this release.

## Run locally

Use Node.js 24 (same as CI; see package engines in [package.json](chessgame/package.json)) and a compatible npm.

```sh
cd chessgame
npm ci --include=optional
npm run dev
```

Open http://localhost:3000.

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

The build produces `chessgame/out/`, a static export. For a GitHub Pages-style build use `GITHUB_REPOSITORY=isampedro98/ChessGame npm run build`; the configured base path is `/ChessGame`. No server runtime, API keys or external engine are required.

## Architecture

| Layer | Responsibility |
| --- | --- |
| `chessgame/src/domain/chess/` | Canonical legal moves, game state, undo, FEN, SAN/PGN, repetition and Zobrist hashing. |
| `chessgame/src/domain/chess-ai/` | Positional evaluation, iterative deepening, negamax/alpha-beta, bounded quiescence, transposition table, analysis and coach. |
| `chessgame/src/application/chess/` | Game archives, statistics, termination and preferences independent of React. |
| `chessgame/src/infrastructure/` | Cancelable search workers and browser storage. |
| `chessgame/src/app/` | Responsive Next.js/React UI, translation, session orchestration and 2D board. |
| `chessgame/src/chess-scene/` | Three.js models, materials, camera and rendering; never owns the chess rules. |

Both board views use the same canonical move path. Worker requests reconstruct the complete initial FEN and legal history; stale moves are discarded. Rendering and board orientation do not change game state.

Read the [engine algorithm inventory](docs/ENGINE-ALGORITHMS.md), [performance report](docs/ENGINE-PERFORMANCE.md), [calibration](docs/ENGINE-CALIBRATION.md) and [independent Stockfish reference](docs/ENGINE-REFERENCE.md). The production engine is built in-house; Stockfish is only an offline test reference. Research into graph-based ordering is preserved in [experimental-thoughts](https://github.com/isampedro98/ChessGame/tree/experimental-thoughts), not included in this release.

## Data and compatibility

- Game JSON schema **3** stores `initialFEN` plus each move and the resulting FEN. Replay validates the move and exact resulting position. Older schema 1/2 archives are supported within their original constraints.
- Import FEN uses the supplied side to move, castling/en-passant state and move counters. Structural legality checks do not prove that every imported position is reachable from the starting position.
- PGN/SAN export is available via game statistics; general PGN import is not implemented.
- Statistics schema 1, UI preferences and the versioned analysis archive live in browser localStorage. Export important data before clearing browser storage. Schema versions are independent of the app release version.

## Verification and deployment

GitHub Actions validates pull requests to `main` and `develop` (Node 24, clean install, both npm advisory audits, lint, tests and build). Pushes to `main` run the same checks and deploy the static export to GitHub Pages. See [CI](.github/workflows/ci.yml) and [deployment](.github/workflows/nextjs.yml).

Optional browser checks in `chessgame/scripts/` use Python Playwright and Chromium against a static export. See [3D validation](docs/3D-VALIDATION.md), [analysis](docs/GAME-ANALYSIS.md), [coach](docs/MOVE-COACH.md) and [release validation](docs/RELEASE-1.0.0.md) for reproducible scope and limitations.

## Roadmap and contributions

The 1.0.0 release is the functional baseline of the chess laboratory. See [TODOs.md](TODOs.md) for the active backlog, [IMPROVEMENTS.md](IMPROVEMENTS.md) for historical specifications, and [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines. A comprehensive follow-up audit is still pending.

## References and license

Three.js piece-modeling inspiration: [Sushant-Coder-01/chess3d](https://github.com/Sushant-Coder-01/chess3d) (lathe profiles, composite groups and crowns/merlons adapted to ChessGame’s own style).

MIT — see [LICENSE](LICENSE).
