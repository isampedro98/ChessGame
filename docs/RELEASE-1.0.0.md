# ChessGame 1.0.0 — functional lab release

Date: 2026-12-30.

## Scope

- Interactive 2D/3D, local and human-versus-engine chess; five relative levels.
- Canonical rules, FEN/SAN/PGN export, game JSON replay, Zobrist repetition and draw context.
- In-house iterative deepening, negamax/alpha-beta, bounded quiescence and transposition table.
- Two-sided analysis, estimated accuracy/ACPL, local summaries and opt-in explainable pre-move coach.
- Responsive interface in English and Spanish; static GitHub Pages deployment.

## Deferred explicitly

The owner approved publication of the functional baseline now and deferred the integral audit (RELEASE-02). This is not a claim of comprehensive correctness, accessibility, physical-device performance, formal chess rating or full FIDE tournament rule compliance. Clocks, multiplayer, general PGN import, deeper PV and objective coaching-quality validation, advanced graphics profiling, persistence improvements and broader independent engine calibration remain in [TODOs.md](../TODOs.md). Graph research remains isolated on the experimental branch. No dependency or data-schema changes are needed for this release.

## Release corrections

- Align package and lockfile to 1.0.0; app version derives from the package at build time.
- Eliminate strict TypeScript errors in test fixtures without changing search or measurement rules.
- Reject invalid FEN king counts, back-rank pawns and nonmoving kings in check; preserve legal positions where the current side is checked. This is structural validation, not a complete retrograde proof.

## Reproduce validation

From `chessgame/` under Node 24:

```sh
npm ci --include=optional
npm run typecheck
npm audit --audit-level=high
npm audit --omit=dev --audit-level=high
npm run lint
npm test
GITHUB_REPOSITORY=isampedro98/ChessGame npm run build
CHESS_BROWSER_EXECUTABLE=/path/to/chromium python scripts/release_smoke.py
```

Browser smoke tests are optional Python Playwright scripts. CI validates and deploys `main`; confirm the deployment separately from local testing.

### Local release candidate results

Node 24.24.0: clean npm install, strict TypeScript, ESLint, 137/137 Vitest tests in 31 files, full and production npm audits (zero reported advisories), and production static export with `/ChessGame/` base path passed. Headless Chromium 158 at 390×844 passed the new release smoke test: visible 1.0.0 version, rejection of an invalid FEN, legal mate coaching, terminal game result, analysis worker and Spanish translation. The browser was provisioned outside the package. This verifies the release candidate on the host; remote deployment and physical-device validation are distinct.
