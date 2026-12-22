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
2. [ ] Design tokens, UI primitives, both shells, navigation
3. [ ] Domain schemas, seed data, services, selectors, permissions, isolation tests
4. [ ] Login, MFA, roles, route protection, support access
5. [ ] Client: overview, incidents, incident detail, approvals
6. [ ] Simulation engine and four scenarios
7. [ ] Remaining client screens
8. [ ] Super Admin portal
9. [ ] Integrations, onboarding, policies, reports
10. [ ] Guided demo, reset, command palette, notifications
11. [ ] Accessibility, responsive, performance, polish
12. [ ] Final audit against "Done means"

## Next
Phase 2.
