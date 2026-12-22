# AEGIS Client Integration and Onboarding Guide

This document defines **what a client gives AEGIS**, **what AEGIS does with each input**, and **how those inputs flow into investigation inside our systems**. It is the checklist for onboarding a new client and the reference for the Integrations page in the frontend.

> **Status.** The current repository is a simulated investor demo. Nothing here is implemented as a live connector yet. This guide describes the intended production design. The frontend Integrations page (`/integrations`) mirrors it using fictional demo data.

---

## 1. Principles

1. **Read first, act later.** Every client starts with read-only access. Action permissions are separate, tightly scoped, and off by default.
2. **Least privilege.** Each credential gets only the permissions needed for the data it provides. No shared admin keys.
3. **Human approval for sensitive actions.** Even after action permissions are enabled, sensitive actions go through the approval policy the client defines (section 10).
4. **Everything is auditable.** Every ingestion, agent decision, approval and action is written to the audit log.
5. **Paperwork before data.** No connector is enabled until written permission and a data processing agreement are in place (section 9).
6. **Client-controlled revocation.** The client can revoke any credential at any time. AEGIS must degrade gracefully and report which coverage was lost.

---

## 2. Summary of client inputs

| # | Input | Access level | What AEGIS gets | Primary consumers |
| --- | --- | --- | --- | --- |
| 1 | Read-only cloud access | Read | Cloud audit logs (for example CloudTrail), resource inventory | Pathfinder, Sentinel, VulnCore |
| 2 | Identity provider access | Read | Login events, admin and role changes | Sentinel, Investigator |
| 3 | Log shipper | Write to AEGIS only | Server and application log files | Sentinel, Investigator |
| 4 | SDK / ingestion API key | Write to AEGIS only | Custom business events (refunds, payouts, data exports) | Sentinel, Investigator |
| 5 | Security tool connections | Read (SIEM export for banks) | Firewall, edge and endpoint telemetry and alerts | Sentinel, Oracle, Investigator |
| 6 | Limited action permissions | Narrow write | Ability to run a short allowlist of response actions | Guardian |
| 7 | Asset list and approval policy | Document / config | Criticality, ownership, who may approve | Command, Pathfinder, Guardian |
| 8 | Paperwork | Legal | Permission to monitor, DPA, retention terms | Whole company |

---

## 3. Read-only cloud access

**What the client provides.** A read-only role in AWS, Azure or Google Cloud that AEGIS can assume or authenticate with.

**Data pulled.**
- Cloud audit logs (AWS CloudTrail, Azure Activity Log, Google Cloud Audit Logs): who did what to which resource.
- Resource inventory and configuration metadata: instances, storage, networks, security groups, IAM entities.

**How AEGIS uses it.**
- **Pathfinder** builds the asset inventory and dependency graph.
- **Sentinel** detects suspicious control-plane activity (new access keys, policy changes, unusual regions, disabled logging).
- **VulnCore** flags configuration exposure (public storage, open ports, permissive roles).

**Least-privilege guidance.**
- Use the cloud provider's managed read-only or audit roles, scoped to the accounts, subscriptions or projects in scope.
- Prefer cross-account role assumption with an external ID over long-lived keys.
- Never request permissions that read object contents or secrets. AEGIS needs metadata and logs, not customer data.

**Verification at onboarding.** A connectivity check that lists a sample of audit events and resources, with no write calls.

---

## 4. Identity provider access

**What the client provides.** A read-only API key or application for the system that runs logins (Okta, Auth0, Azure AD / Entra ID, or similar).

**Data pulled.**
- Authentication events: successes, failures, MFA challenges, source network and device.
- Administrative changes: role grants, group changes, new admins, MFA resets, API token creation.

**How AEGIS uses it.**
- **Sentinel** detects credential abuse, impossible travel, MFA fatigue and privilege changes.
- **Investigator** correlates login anomalies with host, cloud and application activity into one timeline.

**Least-privilege guidance.**
- Read-only scope for system or audit logs and user/group metadata only.
- No permission to read credentials, factor secrets or modify users.

---

## 5. The log shipper

**What the client provides.** They install the AEGIS agent, or Fluent Bit configured to forward to AEGIS, on their servers.

**Data pulled.** Server and application log files: system auth logs, web server logs, application logs, container logs.

**How AEGIS uses it.**
- **Sentinel** scores log streams against behavioral baselines.
- **Investigator** retrieves surrounding log context during an incident.

**Operational guidance.**
- Provide a vetted config template that ships only the agreed log paths.
- Support field-level redaction before data leaves the client (for example tokens, card numbers, personal data).
- Transport over TLS with a per-client credential. Buffer locally so a short outage does not lose data.
- The shipper only sends data **to** AEGIS. It does not accept inbound commands.

---

## 6. SDK or ingestion API key

**What the client provides.** They add the AEGIS SDK to their application, or call the ingestion API with a per-client key, to send **custom business events** that infrastructure logs cannot express: refunds, payouts, data exports, permission changes, large transfers.

**How AEGIS uses it.**
- **Sentinel** detects business-logic abuse (a support account issuing many refunds, bulk exports at odd hours).
- **Investigator** ties business events to the identity and infrastructure activity around them.

**Operational guidance.**
- Define a small, versioned event schema (actor, action, target, amount or count, timestamp, source).
- Keys are per client and per environment, rotatable, and scoped to ingestion only.
- Send identifiers, not full personal data, wherever possible.

---

## 7. Security tool connections

**What the client provides.** API access to existing tools: firewall, Cloudflare or other edge/WAF, and endpoint protection. For a bank or other regulated client, also their existing SIEM (for example Splunk) through an export feed.

**Data pulled.** Alerts, blocked traffic, WAF events, endpoint detections and host status.

**How AEGIS uses it.**
- **Sentinel** and **Oracle** correlate third-party alerts with AEGIS's own signals to raise confidence and cut false positives.
- **Investigator** pulls tool context into the incident timeline.
- A SIEM export feed means AEGIS augments the client's existing process instead of replacing it.

**Guidance.**
- Start read-only. Any ability to act through these tools (for example blocking an IP at the firewall) belongs to section 8, not here.

---

## 8. Limited action permissions

**What the client provides.** A separate credential for a **short allowlist** of response actions, for example:

- Revoke a user session.
- Block an IP address.

and nothing more.

**Rules.**
- **Off by default.** Enabled per action, per client, only after the client trusts the system and has seen it operate in read-only mode.
- **Separate credentials** from the read-only connections, so revoking actions never breaks monitoring.
- **Approval-gated.** Guardian proposes an action with risk, blast radius and rollback. Sensitive actions require explicit approval per the client's policy (section 10).
- **Reversible where possible.** Blocks and revocations should be time-limited or have a documented rollback.
- **Fully logged.** Who proposed, who approved, what ran, and the result.

**Never in scope.** Deleting data, modifying infrastructure, disabling security controls, or any action not on the allowlist.

---

## 9. Asset list and approval policy

**Asset list.** The client tells AEGIS which systems are critical and who owns what.

| Field | Purpose |
| --- | --- |
| Asset identifier | Match logs and events to assets |
| Environment (production, staging, shared) | Prioritize risk |
| Criticality | Weight severity and response urgency |
| Owner / team | Route notifications and approvals |

**Approval policy.** The client defines which actions may run automatically (if any), which need approval, and **who is allowed to approve**. AEGIS enforces this in Guardian and records each decision.

---

## 10. The paperwork

Required **before** any connector is enabled.

1. **Written permission to monitor** the client's systems, naming the in-scope accounts, environments and tools.
2. **Data processing agreement (DPA)** covering what data is processed, where it is stored, and the roles of each party.
3. **Retention terms**: how long AEGIS may keep each class of data, and deletion on termination.

These should be recorded against the client and reviewed whenever scope changes.

---

## 11. Onboarding order

Recommended sequence, matching the "trust ladder":

1. Paperwork signed (section 10).
2. Asset list and approval policy agreed (section 9).
3. Identity provider and cloud read-only access (sections 3, 4). Fastest route to meaningful detections.
4. Log shipper and SDK (sections 5, 6).
5. Security tool connections (section 7).
6. A period of **read-only operation** where AEGIS proposes but cannot act, so the client can judge detection quality.
7. Limited action permissions (section 8), enabled one action at a time.

---

## 12. How inputs flow into investigation

```
Client systems                       AEGIS
--------------                       -----
Cloud audit logs      ─┐
Identity events       ─┤
Server / app logs     ─┼─► Ingestion ─► Normalization ─► Sentinel (detect)
SDK business events   ─┤        (per-client keys,         │
Security tool alerts  ─┘         redaction, TLS)          ▼
                                                    AEGIS Command (correlate, assign)
Asset list + policy ──────────────────────────────►       │
                                                          ▼
                                   Investigator (timeline, evidence, confidence)
                                            │            ▲
                                  Oracle (threat context)│
                                            ▼
                                   Guardian (propose response)
                                            │
                          Approval per client policy (human)
                                            │
                          Allowlisted action via limited permissions
                                            │
                                   Recovery (verify) ─► Audit log
```

Stages:

1. **Ingest.** Each source arrives over its own authenticated channel and is tagged with client, environment and source.
2. **Normalize.** Events are mapped to one schema (actor, action, target, asset, time, severity hints) so different sources can be correlated.
3. **Detect.** Sentinel scores events against baselines and rules, producing security events.
4. **Correlate and decide.** Command groups related events into an incident and assigns Investigator, using the asset list for criticality and ownership.
5. **Investigate.** Investigator builds the timeline and evidence set across sources, with a stated confidence for each finding. Oracle adds threat context.
6. **Propose.** Guardian drafts a response using only the allowlisted actions for that client.
7. **Approve and act.** The approval policy decides who must approve. Only then does the action run.
8. **Verify and record.** Recovery confirms the outcome. Everything is written to the audit log.

---

## 13. Data handling and security requirements

- Per-client isolation of data, credentials and keys.
- Encryption in transit (TLS) and at rest.
- Secrets stored in a managed secret store, never in code or logs.
- Redaction at the shipper and SDK where possible, minimizing personal data collected.
- Retention enforced automatically per the signed terms, with deletion on request or termination.
- Access to client data by AEGIS staff is role-based and logged.
- A documented process for **credential rotation** and **emergency revocation** by the client.

---

## 14. Onboarding checklist

Copy per client.

- [ ] Written permission to monitor signed
- [ ] DPA signed
- [ ] Retention terms agreed
- [ ] Asset list received and loaded
- [ ] Approval policy received (including named approvers)
- [ ] Cloud read-only role created and verified
- [ ] Identity provider read-only access created and verified
- [ ] Log shipper installed, paths and redaction confirmed
- [ ] SDK or ingestion key issued, event schema agreed
- [ ] Security tool connections made (and SIEM export, if applicable)
- [ ] Read-only operation period completed and reviewed with client
- [ ] Limited action permissions enabled (list each action and the date)

---

## 15. Frontend mapping

| Concept | Frontend location |
| --- | --- |
| Connection status for each input, trust-ladder stage | `/integrations` page |
| Action permissions toggles (off by default, simulated) | `/integrations` page, "Limited action permissions" |
| Paperwork checklist | `/integrations` page |
| Approval of proposed actions | Incident drawer and Security Simulation approval gate |
| Audit of enabling or changing permissions | `/audit` page |

Demo data for the Integrations page lives in `frontend/src/lib/data/integrations.ts` and is fictional.

---

## 16. Open questions

- Which cloud provider and identity provider do the first clients use? That sets the first two connectors to build.
- What retention period do target clients (especially banks) require?
- Which actions beyond session revocation and IP blocking, if any, will clients ask for?
- Will the first deployments be SaaS-hosted or require in-client-VPC deployment?
