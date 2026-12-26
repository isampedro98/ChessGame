# ADR 0001 — Incremental application boundaries
Status: accepted on develop

## Context
The home page combined UI, game lifecycle, archive parsing, local storage, training, and statistics. This tightly coupled the engine and browser session to presentation.

## Decision
Keep the existing static Next.js application and domain engine. Use small pure application modules for archive replay, session termination and statistics. Inject a storage port at the infrastructure boundary; keep browser downloads there. Orchestrate these through React hooks. The page composes components, not data formats.

Sessions have a stable per-session identity; finalization is idempotent and independent of summary visibility. The move cap is a casual application policy, distinct from an engine rules outcome. An interrupted session is recorded as abandoned, not a draw.

## Consequences
Core application logic can be tested without mounting React or running a browser. Future bot search, active game persistence and multiplayer adapters can build on these boundaries. The current mutable Game engine is retained; session hooks remain responsible for refreshing the UI. Static hosting is unchanged. Browser integration tests are still necessary.
