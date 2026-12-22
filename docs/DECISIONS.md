# Decisions

Ambiguities resolved with the simplest option that fits the build prompt.

| # | Decision | Reason |
| --- | --- | --- |
| 1 | Rebuild the existing single-tenant demo in place under `frontend/`, replacing its routes. Reuse ideas, not files. | The old app had no tenant model. Keeping both would give two competing architectures. |
| 2 | Disable `cacheComponents` / `partialPrefetching` (scaffold defaults). | Every route is client-state behind a login. Cache Components adds Suspense-around-params rules and keeps hidden routes mounted, which risks stale drawers. Nothing here benefits from server caching. |
| 3 | Fonts via the `geist` npm package (bundled files), not `next/font/google`. | Prompt rule: must work offline, no CDN. |
| 4 | shadcn/ui pattern implemented by hand: Radix primitives wrapped in `components/ui`, `cva` variants, `cn()` helper. No shadcn CLI. | CLI needs network and rewrites config. Same result, fewer moving parts. |
| 5 | The whole demo dataset is generated deterministically at load from a seeded PRNG and `DEMO_NOW`. Only the *mutable* store (session, theme, db) is persisted, debounced, under a versioned key with a safe fallback. | Same clicks give same results; a reset always returns to a clean state. |
| 6 | The demo clock is tick-driven (1s per engine tick) starting at `DEMO_NOW`. | Keeps time deterministic and drives support-session countdowns and the simulation. |
| 7 | Services read the Zustand db directly (mock implementation) behind async typed functions with a fixed delay. UI imports only `services/`. | Matches the "real API replaces mock implementations" requirement. |
| 8 | Support access sessions give a client context with role `auditor` plus a `support` flag, so all existing read-only rules apply. | Reuses the permission matrix; no second code path. |
| 9 | Platform Support and Super Admin share the admin shell; the nav and actions are filtered by the permission matrix. | One shell, one matrix. |
| 10 | Light theme is a full token set, not an inversion. | Prompt requires both themes finished. |
| 11 | Charts use Recharts; the agent network and asset graph use React Flow. | As specified. |
