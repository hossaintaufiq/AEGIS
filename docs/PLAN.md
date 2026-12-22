# Build plan and status

Goal: investor-ready, multi-tenant AEGIS frontend (frontend only, simulated data). See the build prompt for the full spec.

## Current architecture (inspected)
- Existing app: Next.js 16 App Router, Tailwind 4, single-tenant, Zustand, Recharts, Framer Motion. No tenant model, no auth, no tests.
- Rebuilt in place on branch `feat/multi-tenant-frontend`.

## Target layout
```
src/app/(auth)/login|forgot-password|mfa
src/app/admin/...           Super Admin portal
src/app/t/[tenantSlug]/...  Client portal
src/components/{ui,layout,charts,shared}
src/features/*              per-domain UI
src/domain/                 zod schemas, enums, permissions
src/data/                   seed, generators, scenarios
src/services/               typed async interfaces + mock impls
src/lib/                    clock, formatting, selectors
src/config/                 brand, agents, navigation, plans
```

## Phases
Status key: [x] done, [~] partial, [ ] not started.

1. [x] Inspect repo, write PLAN / SCREENS / DECISIONS
2. [x] Design tokens, UI primitives, both shells, navigation (verified in browser, dark theme; light theme tokens defined, visual check pending)
3. [x] Domain schemas, seed data, services, selectors, permissions, isolation tests (31 Vitest tests passing; API_CONTRACT.md still to write)
4. [~] Login, MFA, roles, route protection, support access (login/MFA/SSO/forgot/guards/cross-tenant audit done; support-session start UI is in the admin client detail, phase 8)
5. [x] Client: overview, incidents, incident detail, approvals
6. [x] Simulation engine and four scenarios (7 Vitest tests; full browser run verified)
7. [x] Remaining client screens (branches feat/client-investigation-screens, feat/client-governance-screens)
8. [x] Super Admin portal (all 12 admin screens, support sessions, isolation probe; 45 tests)
9. [x] Integrations, onboarding, policies, reports (delivered with the governance module)
10. [x] Guided demo, reset, command palette, notifications
11. [x] Accessibility (axe-core in Playwright, both themes), polish; responsive checked lightly (see README known limits)
12. [x] README, API contract, Playwright suite, screenshots, final verification

## Next
Phase 10 (command palette, guided demo), 11 (accessibility, responsive, light-theme check), 12 (Playwright, README, API contract, final audit).
