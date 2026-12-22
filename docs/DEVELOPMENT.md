# AEGIS: developer guide

Setup, demo accounts, presenter script, architecture and verification. The investor overview is in the [README](../README.md).

**Autonomous AI cyber defense, with a person always in control.**

AEGIS is a platform concept in which a team of specialized AI agents watches a company's environment, investigates suspicious activity, explains what it found in plain language, and proposes a response. Nothing destructive happens until a person approves it, and every step is on an audit trail that cannot be edited.

This repository holds the **investor-demo frontend**: a complete multi-tenant product experience with no backend. Everything you see is generated deterministically in the browser, and all people, companies, domains and IP addresses are fictional.

> **Demo environment: simulated data.** No real scans, agents, integrations or defensive actions exist. A banner says so on every screen, in both portals and on the login page.

---

## What is in the demo

Two portals, one codebase.

| Portal | Address | Who uses it |
| --- | --- | --- |
| **Client portal** | `/t/<client>` | A company's security team: Client Admin, Security Analyst, Approver, Auditor |
| **Super Admin portal** | `/admin` | AEGIS staff: Super Admin, Platform Support |

**Eight fictional clients.** Three have rich data (Nodibazar, e-commerce; Harbourline Bank, which requires two approvers for high-impact actions; Tessaly Cloud, SaaS). Five show other lifecycle states: trial, onboarding, degraded integration, overdue invoice, suspended.

**Client portal screens:** overview with an explained posture score, incidents (list and detail with cited evidence, competing hypotheses and "what we don't know"), approvals, Ask AEGIS (cited answers), events, threat intelligence, vulnerabilities, assets (list and dependency graph), AI agents (network and detail), simulation lab, integrations (with a connection wizard), policies (approval rules and kill switch), reports, audit log (with CSV export), team, settings (API keys shown once, webhooks, retention), and an onboarding checklist.

**Super Admin screens:** platform overview, clients (list, detail, four-step create wizard), agent operations, usage, billing, platform health, templates, **tenant isolation probe**, platform audit, platform team, platform settings.

**Cross-cutting:** command palette (`Ctrl/Cmd+K`), guided investor tour (`Ctrl/Cmd+Shift+D`), notifications, dark and light themes, URL-persisted filters, role and tenant switcher, full demo reset, 404 / error / session-ended pages.

## The ideas worth showing

1. **Agents propose, people decide.** Policy sets who must approve each action by type and asset criticality. The requester can never approve their own action. High-impact actions at Harbourline need two different approvers.
2. **Strict tenant isolation.** Every service takes a tenant context. Another client's record ID looks exactly like one that doesn't exist. Opening another client's URL shows "Access denied" and writes a platform audit entry.
3. **Staff see metadata, not data.** Super Admin sees counts, plans and health. To look inside a client they start a *support session*: reason required, 15/30/60 minutes, read-only, a countdown banner, and visible in the client's own audit log.
4. **Explainable.** Posture score lists exactly what lowered it. Incident narratives cite evidence for every sentence. Every dashboard number is computed from the same records as the list behind it.
5. **A kill switch** that stops every agent action immediately.

## Getting started

Requires Node.js 20 or newer. Works fully offline.

```bash
cd frontend
npm install
npm run dev          # http://localhost:3000
```

Other commands:

```bash
npm run check        # typecheck, lint, unit tests, production build
npm run test         # Vitest (45 tests)
npm run build && npm run test:e2e   # Playwright end-to-end and accessibility
npx playwright test e2e/screenshots.spec.ts   # regenerate docs/screenshots
```

Playwright uses an installed Chrome (`channel: "chrome"`) and serves the production build on port 3101.

### Demo accounts

Password for every account: **`demo-password`**. Any six digits pass the simulated MFA step. Or use **Sign in with SSO** on the login page to skip both.

| Role | Email | Lands in |
| --- | --- | --- |
| Super Admin | `ravi.castellan@aegis.example` | `/admin` |
| Platform Support | `tomas.brandt@aegis.example` | `/admin` |
| Client Admin | shown on the login page | Nodibazar |
| Security Analyst | shown on the login page | Nodibazar |
| Approver | shown on the login page | Nodibazar |
| Auditor | shown on the login page | Nodibazar |
| Approver (bank) | shown on the login page | Harbourline Bank |

The login page has a "Use this account" button for each, so you never need to copy an address.

## Presenter script (about 6 minutes)

Shortcut: press `Ctrl/Cmd+Shift+D` for a built-in seven-step tour. Or run it by hand:

1. **Login.** Point out the demo label and the role cards. Sign in as **Client Admin** with SSO.
2. **Overview.** Open "Why the score is what it is": every point deducted is traced to a count. Click the incident number to show the list matches.
3. **An incident.** Open the newest high-severity one. Show the narrative with its evidence chips, the competing hypotheses, and the "what we do not know" box.
4. **Approvals.** Sign in as **Security Analyst**: there is no Approve button, only an explanation. Switch to **Approver** from the account menu and approve one. The queue shrinks, and the audit log gains an entry.
5. **Simulation lab.** Start "Privilege escalation" at 4x. It runs by itself, then stops at a gate. Approve once: it still waits for a second, different approver.
6. **Policies.** Show the approval matrix, try the policy simulator, then turn on the kill switch. Return to the overview to see it flagged.
7. **Isolation.** Change the URL to `/t/harbourline-bank` while signed in as Nodibazar: access denied.
8. **Super Admin.** Sign in as Super Admin. Show clients (metadata only), run the **isolation probe** (every attempt blocked), then start a **support session** on Harbourline. Note the banner, the countdown, and that nothing can be changed.
9. **Reset** from the account menu returns everything to the starting state.

## What is real and what is simulated

| Real in this repo | Simulated |
| --- | --- |
| The permission matrix, enforced in every service call and tested | Authentication: demo password, any-six-digits MFA, fake SSO |
| Tenant isolation rules and the cross-tenant audit trail | Every "AI": agents, summaries and Ask AEGIS answers are scripted, deterministic data |
| Two-approver policy logic, self-approval block, kill switch | Integrations, scans, log ingestion, billing, email |
| Support-session lifecycle, expiry on the demo clock | Latency (a fixed 140 ms delay so loading states show) |
| Deterministic data generation from a seeded generator | The clock: a simulated time starting 22 Dec 2026, 09:30 UTC |

Rules the data follows: no `Math.random()` (a test fails if it appears in source), `.example` domains only, IPs only from documentation ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24). State is stored in `localStorage` under a versioned key and falls back to a clean seed if it is missing or incompatible.

## Connecting a real backend

The UI calls only typed functions in `frontend/src/services/`. Keep the signatures, replace the bodies with HTTP calls, and map errors to the five `ServiceError` codes. The full contract, including every function, its permission, error mapping and the isolation rules a backend must keep, is in [`docs/API_CONTRACT.md`](API_CONTRACT.md). What clients send in (log shippers, SDK, ingestion keys) is in [`docs/CLIENT-INTEGRATION.md`](CLIENT-INTEGRATION.md).

## Architecture

```
frontend/src
  domain/       Zod schemas, permission matrix, tenant context, approval policy, simulation types
  data/         seeded generator, tenant profiles, incident templates, demo accounts
  services/     the only layer UI may call (the future API boundary)
  sim/          deterministic simulation engine and four scenarios
  stores/       one persisted Zustand store (db, clock, session, theme, simulation)
  features/     one folder per screen group (client + admin + auth + demo)
  components/   ui primitives (Radix + cva), shared, charts, layout, guards
  app/          Next.js routes: /login, /t/[slug]/..., /admin/...
tests/          Vitest: data integrity, isolation, permissions, simulation, admin
e2e/            Playwright: 13 flows, axe accessibility audit, screenshot generator
```

Stack: Next.js 16 (App Router), React 19, strict TypeScript, Tailwind 4, Radix, lucide, Recharts, React Flow, Zustand, Zod, React Hook Form, Vitest, Playwright with axe-core. Design choices and the reasons for them are in [`docs/DECISIONS.md`](DECISIONS.md); build phases in [`docs/PLAN.md`](PLAN.md); screen checklist in [`docs/SCREENS.md`](SCREENS.md).

## Verification

Run on the branch `feat/quality-and-docs`:

- `tsc --noEmit`, ESLint and `next build`: clean.
- Vitest: 45 tests pass.
- Playwright: 13 flow tests pass (login and MFA, redirects, role limits on approvals, cross-tenant denial and audit, filters surviving reload, simulation through a real approval gate, kill switch, support session, platform-support limits, isolation probe, reset).
- axe-core (WCAG 2.0/2.1 A and AA, serious and critical): zero violations on the client portal, admin portal and login, in dark and light themes. This is an automated scan only. It does not replace testing with a screen reader.
- Screenshots at 1440 px in both themes are in [`docs/screenshots`](screenshots).

## Known limits

- Desktop first. Layouts adapt down to tablet and a mobile navigation drawer exists, but small screens were checked less than 1440 px.
- Tables are accessible plain tables, not TanStack Table: sorting and paging are done in services.
- Native `<select>` elements are used in place of Radix Select for reliability and accessibility.
- There is no real-time sync between browser tabs.
- Data persists per browser. Clear it with **Reset demo**.

## Roadmap

Real authentication and SSO, an ingestion API, a real agent runtime behind the same approval gate, per-tenant encryption, and a signed, exportable audit trail.

---

*AEGIS is a concept and demonstration. All names, organizations and data are fictional and any resemblance to real ones is coincidental.*
