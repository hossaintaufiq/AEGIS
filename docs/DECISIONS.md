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
| 12 | Native `<select>` instead of Radix Select. | Better keyboard, mobile and screen-reader behavior for free, and far less code. Styled consistently through one `Select` primitive. |
| 13 | A plain accessible table component instead of TanStack Table. | Sorting, filtering and paging live in the services (so they match a real API), leaving the table purely presentational. TanStack would add a second state model for no gain. |
| 14 | Persisted state is flushed on `pagehide` and `visibilitychange`, not only on the 400 ms debounce. | End-to-end tests found that a reload right after an action could lose it. |
| 15 | Platform staff accounts have no client-data permissions at all. A support session is a client context with role `auditor` plus a session id; services reject writes whenever a session id is present. | The only path to client data is auditable, and a mistake in role mapping cannot grant write access. |
| 16 | The isolation probe runs the real services as tenant A against tenant B's IDs, rather than printing a canned "passed". | The page is evidence, not decoration. If a service leaked, the probe would show it. |
| 17 | The guided tour drives real screens and switches accounts as needed, instead of overlaying fake highlights. | Nothing in the tour can drift from the product. |
| 18 | Accessibility is checked by axe-core in Playwright (WCAG 2.0/2.1 A and AA, serious and critical) in both themes. Colors `--ok`, `--high` (light) and the danger button text were adjusted after it found contrast failures. | Automated checks are a floor, not a certification. A screen-reader pass is still recommended before launch. |
