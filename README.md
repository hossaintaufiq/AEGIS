# AEGIS

**Autonomous AI Cyber Defense Platform**

> *Intelligent Defense. Coordinated Response. Autonomous Security.*

AEGIS is a security operations platform concept in which a team of specialized AI agents continuously monitors infrastructure, discovers vulnerabilities, investigates suspicious behavior and coordinates defensive responses, with a human approving anything sensitive.

This repository currently contains the **investor-demo frontend**: an interactive enterprise command center that shows how AEGIS is intended to work.

> **Everything in this demo is simulated.** All telemetry, assets, agents, vulnerabilities, indicators and defensive actions are fictional and produced by a deterministic in-browser simulation engine. No real scans run, no real infrastructure is connected, and no real AI agents are operating. Simulated data is labelled as such throughout the UI.

---

## Project goal

Security teams today work across disconnected tools: one for detection, another for asset inventory, another for vulnerability scanning, another for response. Analysts stitch the picture together by hand, under time pressure.

The goal of AEGIS is to replace that patchwork with **one coordinated system**:

1. **Continuous security awareness.** Know what assets exist, how they depend on each other, and how they behave.
2. **Multi-agent intelligence.** Specialist agents (detection, discovery, vulnerability analysis, investigation, response, verification, threat intelligence) each own a job and hand work to each other, orchestrated by a central command agent.
3. **Real-time threat detection.** Turn raw telemetry into scored, categorized security events.
4. **Coordinated incident investigation.** Correlate evidence across sources into a single timeline with stated confidence.
5. **Policy-controlled automated defense.** Agents propose containment with risk, blast radius and rollback. Sensitive actions require explicit human approval.
6. **Complete operational transparency.** Every agent activity, decision and approval is recorded in an audit trail.

### What this demo is for

The frontend exists to let an investor, a technical evaluator or an early customer understand, within about a minute, that AEGIS:

- **understands the security environment** (inventory, dependencies, posture, risk),
- **coordinates multiple specialized AI agents**, and
- **moves from detection to investigation to controlled defense**, with a human in the loop.

It is a product and UX prototype, not a working security product. See [Limitations](#limitations).

---

## The agent roster

| Agent | Role | Responsibility |
| --- | --- | --- |
| **AEGIS Command** | Orchestrator | Coordinates specialists, assigns work, owns the response plan |
| **Sentinel** | Threat Detection | Inspects telemetry and raises security events |
| **Pathfinder** | Asset Discovery | Maintains inventory and the dependency graph |
| **VulnCore** | Vulnerability Analysis | Scores weaknesses and proposes remediation |
| **Investigator** | Incident Investigation | Correlates evidence and builds incident timelines |
| **Guardian** | Defensive Response | Proposes policy-controlled containment actions |
| **Recovery** | Remediation Verification | Verifies fixes and confirms a return to a safe state |
| **Oracle** | Threat Intelligence | Enriches findings with threat context and indicators |

Each agent has an operational state (Operational, Analyzing, Investigating, Responding, Idle, Degraded), a current task, a confidence indicator, a workload figure, permissions, task history and a log of communication with other agents.

---

## Features

### Pages

| Page | What it shows |
| --- | --- |
| **Overview** | Security Operations Center: six metric cards (each with tooltip and trend), live threat feed with filtering, search, sorting and pause/resume, priority incidents, agent coordination panel, detection timeline |
| **Threat Intelligence** | Severity and category distribution, detection timeline, most targeted assets, recurring behavior patterns, threat indicators. Charts filter each other |
| **AI Agent Network** | Node-based coordination map of all agents, agent cards, detail drawer with permissions, task history and inter-agent communication, demo-only agent actions |
| **Incidents** | Sortable, filterable incident table. Drawer with overview, timeline, evidence, affected assets, involved agents, findings, recommended response, approval state and audit history |
| **Vulnerability Center** | Summary stats and remediation progress, filterable table, detail drawer (description, components, impact, remediation, verification) |
| **Infrastructure** | Asset inventory with health, risk and posture, an interactive dependency map, asset detail drawer |
| **Activity & Audit Logs** | Searchable, filterable record of agent activity, user actions, security events, configuration changes, approvals and responses |
| **Security Simulation** | Three replayable, scripted scenarios (below) |
| **Integrations** | What a client provides (cloud, identity, logs, SDK, security tools), the onboarding trust ladder, approval-gated action permissions and the paperwork checklist. See [`docs/CLIENT-INTEGRATION.md`](docs/CLIENT-INTEGRATION.md) |
| **Settings** | Environment label, telemetry stream, notification and motion preferences, reset demo data |

The shell includes a collapsible sidebar, breadcrumbs, global search (`Ctrl K`), environment selector, notification center, system health indicator and user menu.

### Security Simulation scenarios

Each scenario runs the same way: introduction, agents activating, a growing investigation timeline and evidence list, Command's reasoning summary, a proposed response, an **explicit approval gate**, then an outcome and final report. Scenarios are deterministic and can be replayed.

- **A. Credential Abuse.** Unusual authentication activity on `auth-service-02`, detection, investigation, recommended session revocation.
- **B. Vulnerability Exposure.** An exposed diagnostic service on `worker-cluster-01`, discovery, assessment, proposed remediation and verification.
- **C. Suspicious Privilege Escalation.** Privilege changes on `production-api-01`, multi-agent correlation, proposed containment.

Approving or rejecting changes the shared state: the incident status, event statuses, agent states, vulnerability status (scenario B) and audit log all update, so the rest of the app stays coherent.

---

## Client integration

How a client's systems connect to AEGIS, what each input feeds, and how it flows into investigation is documented in [`docs/CLIENT-INTEGRATION.md`](docs/CLIENT-INTEGRATION.md).

---

## Architecture

```
frontend/
  src/
    app/                    Next.js App Router pages
    components/
      layout/               Sidebar, Topbar, AppShell, logo, navigation
      dashboard/            Metric cards, live threat feed, side panels
      agents/               Network graph, agent card, agent drawer
      incidents/            Incident drawer
      charts/               Recharts wrappers
      simulation/           Scenario picker, runner, report
      shared/               Drawer, Modal, Popover, Tooltip, table controls, UI primitives
    lib/
      data/demo-data.ts     Single source of demo data
      simulation/
        engine.ts           The one central timer
        event-generator.ts  Seeded, deterministic event generation
        agent-coordinator.ts  How agents react to events
        scenarios.ts        Scripted scenario definitions
      utils/                Formatting, metadata, derived metrics
    stores/aegis-store.ts   Zustand store holding the whole simulated state
    hooks/                  Shared hooks
    types/                  Strict TypeScript domain types
```

Design decisions:

- **One simulated state.** Metrics, charts, tables and drawers all derive from the same store, so numbers agree across pages.
- **One timer.** `engine.ts` owns the only `setInterval`. The store's `tick()` is subscribed once in the app shell and cleaned up on unmount.
- **Deterministic by construction.** Events come from a seeded PRNG keyed by sequence number. Timestamps derive from a fixed simulation epoch and are formatted in UTC, so server and client renders match and there are no hydration mismatches.
- **Human in the loop.** Sensitive simulated actions cannot execute without an operator decision, and every decision is written to the audit log.

### Tech stack

Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4, Zustand, Recharts, Framer Motion, Lucide React, Geist font.

### Design language

Dark-first enterprise command center. Deep navy surfaces (`#080C14`, `#0D1421`, `#111B2B`), fine `#1D2B3D` borders, a restrained cyan primary (`#39B8FF`) and violet secondary (`#7C6CFF`), with green, amber and red reserved for status and severity.

---

## Getting started

Requirements: Node.js 20 or newer.

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000>. Start with **Overview**, then **AI Agent Network**, then **Run Security Simulation**.

Other commands:

```bash
npm run build     # production build
npm run start     # serve the production build
npm run lint      # ESLint
npx tsc --noEmit  # type check
```

### Suggested 60-second demo path

1. **Overview:** point out the live feed and that every metric is derived from the same dataset.
2. **AI Agent Network:** show the coordination map, open an agent to show permissions and hand-offs.
3. **Run Security Simulation:** choose Scenario C, watch the agents correlate evidence, read Command's reasoning, then approve the simulated containment.
4. **Incidents / Activity & Audit Logs:** show the resulting incident and the recorded approval.

---

## Limitations

- All data is fictional and resets on page reload. There is no backend, database or persistence.
- There are no real agents, scans, integrations or defensive actions. "AI" behavior is scripted and deterministic.
- Authentication is not implemented. The user is a fixed demo analyst.
- Desktop is the primary target. Smaller screens are supported but less polished.
- There is no automated test suite yet.

## Roadmap ideas

- Backend API and persistence for incidents, approvals and audit records.
- Real telemetry ingestion adapters behind the same event types.
- LLM-backed agent reasoning with the existing policy and approval gates.
- Role-based access control and multi-tenant environments.
- Automated tests for the simulation engine and key flows.

---

## Naming and data notes

Vulnerability identifiers use the `DEMO-VULN-2026-NNN` form and are **not** real CVEs. Network indicators use documentation-reserved address ranges. Any resemblance to real assets or organizations is coincidental.
