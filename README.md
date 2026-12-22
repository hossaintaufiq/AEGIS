# AEGIS

### Autonomous AI cyber defense. Always accountable.

Most companies can't staff a 24/7 security team, and the ones that can drown in alerts. AEGIS puts a team of specialized AI agents on the job: they watch, investigate, explain what they found in plain language, and propose a response. **Nothing consequential happens until a named person approves it**, and every step is written to a record that cannot be edited.

![AEGIS security overview](docs/screenshots/client-overview-dark.png)

> **Status, stated plainly.** This repository is the complete, interactive **product experience** running on simulated data. The agents, ingestion pipeline and server-side services are the next build. Their interface is already specified function by function ([`docs/API_CONTRACT.md`](docs/API_CONTRACT.md)), so the frontend connects to them without redesign. Every screen shows a "Demo environment: simulated data" label.

---

## The problem

- Security teams receive thousands of alerts a day and can investigate a fraction.
- Mid-sized companies can't afford a round-the-clock analyst bench.
- Fully autonomous response scares buyers, because one wrong automated action can take down production.
- Boards and regulators want proof of *who* decided *what*, and *why*.

## The AEGIS answer

| Principle | What the product does |
| --- | --- |
| **Agents propose, people decide** | Eight specialist agents investigate and recommend. Policy sets who must approve each action by type and asset criticality. High-impact actions can require **two different approvers**. Nobody can approve their own request. |
| **Explainable by default** | Every incident narrative cites its evidence, weighs competing explanations and states what AEGIS does not know. The posture score lists exactly what lowered it. |
| **Accountable** | An append-only audit log records every action by a person, an agent or the system, with the approval that allowed it. Exportable. |
| **Safe to trust** | One-click **kill switch** stops all agent actions. Agents hold least-privilege permissions per integration. |
| **Built for multi-tenant** | Strict isolation between clients. AEGIS staff see metadata only, and can enter a client's workspace solely through a time-boxed, read-only, logged support session. |

## See it

Two portals, eight fictional clients, six roles.

| | |
| --- | --- |
| ![Incidents](docs/screenshots/client-incidents-dark.png) **Incidents** with cited evidence and hypotheses | ![Approvals](docs/screenshots/client-approvals-dark.png) **Approvals** with policy-driven, two-person control |
| ![Assets](docs/screenshots/client-assets-dark.png) **Assets** and dependency map | ![Policies](docs/screenshots/client-policies-dark.png) **Policies** and the kill switch |
| ![Admin](docs/screenshots/admin-overview-dark.png) **Super Admin** platform overview | ![Isolation](docs/screenshots/admin-isolation-dark.png) **Tenant isolation** probe: proof, not a promise |

Light theme versions of every screenshot are in [`docs/screenshots`](docs/screenshots).

## What the demo contains

**Client portal:** security overview, incidents, approvals, Ask AEGIS (answers with citations), events, threat intelligence, vulnerabilities, assets, AI agents, a simulation lab with four scenarios that run on their own and stop at a real approval gate, integrations with a connection wizard, policies, reports, audit log, team, settings and onboarding.

**Super Admin portal:** platform overview, clients and a create-client wizard, agent operations, usage, billing, platform health, templates, tenant isolation, platform audit, staff and platform settings.

**Experience:** command palette, a built-in seven-step investor tour, notifications, dark and light themes, full reset.

## Try it in two minutes

```bash
cd frontend
npm install
npm run dev        # open http://localhost:3000
```

Works fully offline. On the login page choose a role and press **Sign in with SSO**, then press `Ctrl/Cmd+Shift+D` for the guided tour. Password for every demo account is `demo-password`; any six digits pass the simulated MFA step.

A six-minute presenter script, every demo account and the architecture are in [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md).

## Quality of the build

- **Tested:** 45 unit tests (permissions, tenant isolation, approval policy, support sessions, simulation, data integrity) and 13 end-to-end browser flows, all passing.
- **Accessible:** automated WCAG 2.1 AA audit across every screen in both themes, zero serious or critical findings. (A manual screen-reader review is still planned.)
- **Deterministic:** the same clicks always give the same result. No randomness in the demo data.
- **Safe to show:** all companies, people, domains and IPs are fictional (`.example` domains and documentation IP ranges only).

## Where this goes next

The hard product questions, namely what the user sees, who approves what, and how isolation and support access behave, are answered and demonstrable. What remains is engineering against a written contract:

| Stage | Work |
| --- | --- |
| **1. Platform core** | Real authentication and SSO, tenant-scoped API implementing [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md), persistent audit log |
| **2. Ingestion** | Log shipper and SDK intake, normalization, integrations (cloud, identity, endpoint). Client inputs are specified in [`docs/CLIENT-INTEGRATION.md`](docs/CLIENT-INTEGRATION.md) |
| **3. Agent runtime** | Real agents behind the same approval gate, evidence-citing LLM reasoning, evaluation harness |
| **4. Trust** | Per-tenant encryption, signed exportable audit trail, compliance reporting |

The existing isolation tests are written to run unchanged against the real API as contract tests.

## Documents

| | |
| --- | --- |
| [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) | Every service function, its permission, error mapping, and isolation rules |
| [`docs/CLIENT-INTEGRATION.md`](docs/CLIENT-INTEGRATION.md) | What a client provides to onboard |
| [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) | Setup, demo accounts, presenter script, architecture |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Design decisions and reasons |
| [`docs/SCREENS.md`](docs/SCREENS.md) | Screen checklist |

---

*AEGIS is a concept demonstration. All names, organizations and data are fictional.*
