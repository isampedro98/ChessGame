# Dependency audit — 2026-12-25 (develop)

Scope: npm lockfile advisories, not a penetration test or proof of exploitability. Counts are vulnerable package entries (including transitive/metavulnerabilities), not distinct CVEs. Registry advisory data is time-dependent.

| Scope | Before | After |
|---|---:|---:|
| Full dependency tree | 23 (6 critical, 10 high, 7 moderate) | 0 |
| npm --omit=dev | 6 (1 critical, 4 high, 1 moderate) | 0 |

Baseline: develop commit c451aca26aafcaa314464d8db0f58647c0b97dfb. Both after counts were obtained against the regenerated lockfile using npm audit --json.

## Remediation
- Next 15.5.4 → 15.5.31, matched eslint-config-next. No Next 16 migration.
- Vitest 2.1.x → 5.1.2 and Vite 8.4.6; upgrade Node types and use Node 24 in validation and deployment, satisfying corrected toolchain's engine/peer ranges.
- Non-forced npm audit fix and compatible updates, including sharp 0.35.6, @typescript-eslint 8.77.0 and Tailwind 4.3.5 (removing the vulnerable tar dependency).
- Scoped override next.postcss = 8.5.35: Next 15 pins 8.4.31 even though the later PostCSS 8 release fixes advisories. Regenerate lockfile so the override actually resolves. Remove this override when Next upgrades its own patched dependency; test build and npm ci after changing it. This is a deviation from Next's exact dependency graph, not an upstream Next patch.
- No npm audit fix --force or legacy peer resolution. No app version bump.
- CI checks production and full dependency tree and fails for high/critical findings; lower severity advisories are visible in logs. Recheck on every develop push and PR, and before Pages deployment.

## Representative advisories
- Next: https://github.com/advisories/GHSA-9qr9-h5gf-34mp
- Vitest: https://github.com/advisories/GHSA-5xrq-8626-4rwp
- Vite: https://github.com/advisories/GHSA-4w7w-66w2-5vf9
- PostCSS: https://github.com/advisories/GHSA-fxqj-rqcc-2cmp
- Sharp: https://github.com/advisories/GHSA-wq5f-xc86-pv6w
- tar: https://github.com/advisories/GHSA-7c32-79xj-j3jp

The application uses Next static export on GitHub Pages and unoptimized images; this reduces exposure to server-only advisory paths, but does not remove supply-chain, local development or build-time risks. This audit does not verify actual deployed assets, dependency provenance, secrets, browser behavior, or runtime reachability of each advisory. Re-run `npm audit` and `npm audit --omit=dev` after lockfile changes.
