import type {
  Agent,
  AgentId,
  AppNotification,
  AuditEvent,
  Incident,
  InfrastructureAsset,
  Vulnerability,
} from "@/types";
import { minutesBefore } from "@/lib/utils/format";

/** Fixed simulation epoch. All demo timestamps derive from this, so SSR and client agree. */
export const SIM_EPOCH = "2026-12-22T09:30:00.000Z";
const ago = (m: number) => minutesBefore(SIM_EPOCH, m);

export const ENVIRONMENT_NAME = "AEGIS DEMO LAB";

/* -------------------------------- Agents -------------------------------- */

export const DEMO_AGENTS: Agent[] = [
  {
    id: "command",
    name: "AEGIS Command",
    role: "Orchestrator",
    responsibility: "Coordinates specialist agents, assigns work and owns the response plan.",
    description:
      "The orchestration layer. Receives signals from every specialist, correlates them into a single operating picture, delegates investigation and response tasks, and enforces the approval policy before any sensitive action is proposed.",
    status: "operational",
    currentTask: "Maintaining unified operating picture across 6 assets",
    confidence: 94,
    lastActivity: ago(0),
    processedEvents: 4812,
    workload: 46,
    permissions: ["Read all agent telemetry", "Assign tasks to agents", "Open and escalate incidents", "Request human approval"],
    history: [
      { time: ago(3), task: "Delegated INC-2041 investigation to Investigator" },
      { time: ago(11), task: "Escalated INC-2041 to Critical" },
      { time: ago(26), task: "Rebalanced Sentinel scan priority toward production tier" },
      { time: ago(48), task: "Closed INC-2036 after Recovery verification" },
    ],
    comms: [
      { time: ago(3), with: "investigator", direction: "sent", message: "Correlate privilege change on production-api-01 with auth anomalies." },
      { time: ago(5), with: "sentinel", direction: "received", message: "Anomalous sudo group modification detected, confidence 0.91." },
      { time: ago(8), with: "guardian", direction: "received", message: "Containment options drafted for INC-2041; awaiting policy review." },
    ],
  },
  {
    id: "sentinel",
    name: "Sentinel",
    role: "Threat Detection",
    responsibility: "Continuously inspects telemetry and raises security events.",
    description:
      "Monitors authentication, network and API telemetry streams using behavioral baselines. Emits scored security events and hands high-severity signals to AEGIS Command.",
    status: "analyzing",
    currentTask: "Scoring authentication telemetry for auth-service-02",
    confidence: 91,
    lastActivity: ago(0),
    processedEvents: 18420,
    workload: 72,
    permissions: ["Read telemetry streams", "Emit security events", "Tune detection thresholds (propose only)"],
    history: [
      { time: ago(5), task: "Flagged privilege group change on production-api-01" },
      { time: ago(14), task: "Raised credential stuffing pattern on auth-service-02" },
      { time: ago(33), task: "Baseline refresh for payment-gateway-01 traffic" },
    ],
    comms: [
      { time: ago(5), with: "command", direction: "sent", message: "Privilege escalation signal on production-api-01, severity Critical." },
      { time: ago(14), with: "command", direction: "sent", message: "Credential abuse cluster, 214 failed logins from 9 networks." },
    ],
  },
  {
    id: "pathfinder",
    name: "Pathfinder",
    role: "Asset Discovery",
    responsibility: "Maintains the live inventory and dependency graph.",
    description:
      "Discovers assets, services and the relationships between them. Keeps the infrastructure graph current so that every other agent reasons about real topology.",
    status: "operational",
    currentTask: "Reconciling service dependency graph",
    confidence: 97,
    lastActivity: ago(1),
    processedEvents: 2310,
    workload: 31,
    permissions: ["Read inventory sources", "Update asset graph", "Tag assets"],
    history: [
      { time: ago(9), task: "Detected new listener on worker-cluster-01:9090" },
      { time: ago(40), task: "Completed inventory reconciliation (6 assets)" },
    ],
    comms: [{ time: ago(9), with: "vulncore", direction: "sent", message: "New exposed listener on worker-cluster-01, please assess." }],
  },
  {
    id: "vulncore",
    name: "VulnCore",
    role: "Vulnerability Analysis",
    responsibility: "Assesses weaknesses and prioritizes remediation by risk.",
    description:
      "Evaluates software and configuration weaknesses against asset exposure and exploit likelihood to produce a risk score and a remediation recommendation.",
    status: "analyzing",
    currentTask: "Scoring exposure of worker-cluster-01 metrics listener",
    confidence: 88,
    lastActivity: ago(2),
    processedEvents: 3894,
    workload: 58,
    permissions: ["Read asset configuration", "Create vulnerability records", "Propose remediation plans"],
    history: [
      { time: ago(7), task: "Scored DEMO-VULN-2026-007 (risk 8.9)" },
      { time: ago(30), task: "Re-assessed auth-service-02 dependencies" },
    ],
    comms: [{ time: ago(7), with: "recovery", direction: "sent", message: "Verify patch for DEMO-VULN-2026-004 on payment-gateway-01." }],
  },
  {
    id: "investigator",
    name: "Investigator",
    role: "Incident Investigation",
    responsibility: "Correlates evidence and builds incident timelines.",
    description:
      "Pulls evidence across authentication, host and API logs, builds a causal timeline and documents findings with the confidence behind each conclusion.",
    status: "investigating",
    currentTask: "Correlating INC-2041 across auth and host logs",
    confidence: 86,
    lastActivity: ago(0),
    processedEvents: 1276,
    workload: 81,
    permissions: ["Read logs and evidence stores", "Write incident findings", "Request additional telemetry"],
    history: [
      { time: ago(3), task: "Linked service-account token reuse to INC-2041" },
      { time: ago(19), task: "Completed INC-2038 root cause analysis" },
    ],
    comms: [
      { time: ago(3), with: "command", direction: "received", message: "Correlate privilege change on production-api-01 with auth anomalies." },
      { time: ago(2), with: "oracle", direction: "sent", message: "Check source ASN 64512-demo against known indicators." },
    ],
  },
  {
    id: "guardian",
    name: "Guardian",
    role: "Defensive Response",
    responsibility: "Proposes policy-controlled containment actions.",
    description:
      "Drafts containment and response actions with blast radius and rollback plans. Never executes sensitive actions without explicit human approval. All actions in this environment are simulated.",
    status: "responding",
    currentTask: "Drafting containment proposal for INC-2041",
    confidence: 82,
    lastActivity: ago(1),
    processedEvents: 640,
    workload: 54,
    permissions: ["Propose containment actions", "Execute pre-approved low-risk actions", "Request human approval for sensitive actions"],
    history: [
      { time: ago(8), task: "Proposed session revocation for INC-2038 (approved, simulated)" },
      { time: ago(22), task: "Rolled back temporary rate limit on auth-service-02" },
    ],
    comms: [{ time: ago(8), with: "command", direction: "sent", message: "Containment options drafted for INC-2041; awaiting policy review." }],
  },
  {
    id: "recovery",
    name: "Recovery",
    role: "Remediation Verification",
    responsibility: "Verifies fixes and confirms return to a safe state.",
    description:
      "Validates that remediations actually closed the weakness, confirms asset health after containment and records verification evidence.",
    status: "idle",
    currentTask: "Standing by for remediation verification requests",
    confidence: null,
    lastActivity: ago(12),
    processedEvents: 512,
    workload: 12,
    permissions: ["Read asset state", "Run verification checks (simulated)", "Update vulnerability status"],
    history: [
      { time: ago(12), task: "Verified DEMO-VULN-2026-003 fixed on auth-service-02" },
      { time: ago(48), task: "Confirmed INC-2036 recovery" },
    ],
    comms: [{ time: ago(12), with: "command", direction: "sent", message: "DEMO-VULN-2026-003 verified closed." }],
  },
  {
    id: "oracle",
    name: "Oracle",
    role: "Threat Intelligence",
    responsibility: "Enriches findings with threat context and indicators.",
    description:
      "Maintains the simulated indicator database and enriches incidents with actor behavior, tactics and known indicator matches. Indicators in this demo are fictional.",
    status: "degraded",
    currentTask: "Indicator feed sync delayed, serving cached intelligence",
    confidence: 63,
    lastActivity: ago(6),
    processedEvents: 2955,
    workload: 38,
    permissions: ["Read indicator feeds", "Enrich events with context"],
    history: [
      { time: ago(6), task: "Feed sync timeout, fell back to cache" },
      { time: ago(27), task: "Matched 3 indicators to INC-2038" },
    ],
    comms: [{ time: ago(2), with: "investigator", direction: "received", message: "Check source ASN 64512-demo against known indicators." }],
  },
];

/* -------------------------------- Assets -------------------------------- */

export const DEMO_ASSETS: InfrastructureAsset[] = [
  {
    id: "production-api-01",
    type: "API Server",
    environment: "Production",
    health: "degraded",
    risk: "critical",
    lastActivity: ago(0),
    posture: 68,
    address: "10.20.1.11",
    owner: "Platform Engineering",
    description: "Primary customer-facing REST API. Routes authenticated traffic to identity, data and job services.",
    dependsOn: ["auth-service-02", "database-primary-01", "worker-cluster-01"],
    position: { x: 330, y: 190 },
  },
  {
    id: "auth-service-02",
    type: "Identity Service",
    environment: "Production",
    health: "healthy",
    risk: "high",
    lastActivity: ago(1),
    posture: 79,
    address: "10.20.1.24",
    owner: "Identity Team",
    description: "Handles authentication, session issuance and service-account tokens.",
    dependsOn: ["database-primary-01"],
    position: { x: 600, y: 70 },
  },
  {
    id: "database-primary-01",
    type: "PostgreSQL Cluster",
    environment: "Production",
    health: "healthy",
    risk: "medium",
    lastActivity: ago(0),
    posture: 88,
    address: "10.20.2.5",
    owner: "Data Platform",
    description: "Primary relational datastore for customer and transaction records.",
    dependsOn: [],
    position: { x: 660, y: 230 },
  },
  {
    id: "payment-gateway-01",
    type: "Payment Gateway",
    environment: "Production",
    health: "healthy",
    risk: "medium",
    lastActivity: ago(2),
    posture: 85,
    address: "10.20.3.8",
    owner: "Payments",
    description: "Tokenizing gateway that brokers payment-processor traffic. Fictional demo service.",
    dependsOn: ["production-api-01", "database-primary-01"],
    position: { x: 80, y: 90 },
  },
  {
    id: "worker-cluster-01",
    type: "Compute Cluster",
    environment: "Production",
    health: "healthy",
    risk: "high",
    lastActivity: ago(1),
    posture: 74,
    address: "10.20.4.0/24",
    owner: "Platform Engineering",
    description: "Background job workers for exports, notifications and data pipelines.",
    dependsOn: ["database-primary-01"],
    position: { x: 520, y: 340 },
  },
  {
    id: "monitoring-node-01",
    type: "Observability Node",
    environment: "Shared Services",
    health: "healthy",
    risk: "low",
    lastActivity: ago(0),
    posture: 93,
    address: "10.20.9.2",
    owner: "Security Operations",
    description: "Collects logs, metrics and traces from all protected assets and feeds AEGIS agents.",
    dependsOn: [],
    position: { x: 90, y: 310 },
  },
];

export const ASSET_IDS = DEMO_ASSETS.map((a) => a.id);

/* ---------------------------- Vulnerabilities ---------------------------- */

type VulnSeed = Omit<Vulnerability, "detectedAt"> & { daysAgo: number };

const vulnSeeds: VulnSeed[] = [
  { id: "DEMO-VULN-2026-001", title: "Over-permissive service account role binding", assetId: "production-api-01", severity: "critical", riskScore: 9.4, daysAgo: 2, status: "in-progress", description: "A service account bound to the API runtime holds administrative group membership that exceeds its operational need.", components: ["runtime-identity", "group-policy"], impact: "A compromised workload could modify local privilege groups and persist with elevated rights.", remediation: "Reduce the service account to least-privilege roles and remove administrative group membership.", verification: "Awaiting Recovery verification after role change is approved." },
  { id: "DEMO-VULN-2026-002", title: "Session tokens lack binding to client context", assetId: "auth-service-02", severity: "high", riskScore: 8.1, daysAgo: 6, status: "open", description: "Issued session tokens are not bound to device or network context, allowing replay from a different origin.", components: ["token-issuer", "session-store"], impact: "Stolen tokens can be replayed from unrelated networks without re-authentication.", remediation: "Bind tokens to client context and shorten idle lifetime. Add anomaly-based step-up.", verification: "Not yet scheduled." },
  { id: "DEMO-VULN-2026-003", title: "Outdated TLS configuration on identity listener", assetId: "auth-service-02", severity: "medium", riskScore: 5.6, daysAgo: 14, status: "verified", description: "Legacy cipher suites were enabled on the identity service listener.", components: ["tls-terminator"], impact: "Weak ciphers could permit downgrade attempts by a network-positioned adversary.", remediation: "Disable legacy suites and enforce modern TLS profile.", verification: "Verified closed by Recovery, 12 minutes ago (simulated)." },
  { id: "DEMO-VULN-2026-004", title: "Verbose error responses expose internal paths", assetId: "payment-gateway-01", severity: "medium", riskScore: 5.2, daysAgo: 9, status: "pending-verification", description: "Unhandled exceptions return stack traces including internal module paths.", components: ["error-handler"], impact: "Information disclosure that assists reconnaissance of internal structure.", remediation: "Return generic error bodies; log detail server-side only.", verification: "Patch applied. Recovery verification queued." },
  { id: "DEMO-VULN-2026-005", title: "Database admin interface reachable from app subnet", assetId: "database-primary-01", severity: "high", riskScore: 7.8, daysAgo: 4, status: "in-progress", description: "The database administrative port accepts connections from the entire application subnet.", components: ["network-acl", "db-listener"], impact: "A compromised application host could attempt administrative access directly.", remediation: "Restrict administrative access to a dedicated bastion segment.", verification: "Firewall change pending approval." },
  { id: "DEMO-VULN-2026-006", title: "Unrotated credentials in job configuration", assetId: "worker-cluster-01", severity: "high", riskScore: 7.4, daysAgo: 11, status: "open", description: "Long-lived credentials are embedded in worker job definitions and have not been rotated.", components: ["job-config", "secret-store"], impact: "Credential disclosure would give long-term access to downstream data stores.", remediation: "Move to short-lived, workload-scoped credentials with automatic rotation.", verification: "Not yet scheduled." },
  { id: "DEMO-VULN-2026-007", title: "Metrics listener exposed without authentication", assetId: "worker-cluster-01", severity: "critical", riskScore: 8.9, daysAgo: 1, status: "open", description: "A diagnostic metrics endpoint is bound to all interfaces without authentication.", components: ["metrics-exporter"], impact: "Reveals internal topology and job metadata; may expose sensitive labels.", remediation: "Bind to loopback or require mutual TLS and network policy.", verification: "Not yet scheduled." },
  { id: "DEMO-VULN-2026-008", title: "Missing rate limiting on token endpoint", assetId: "auth-service-02", severity: "high", riskScore: 7.2, daysAgo: 7, status: "pending-verification", description: "The token issuance endpoint does not throttle repeated failures per identity.", components: ["token-endpoint"], impact: "Enables credential stuffing at scale without lockout.", remediation: "Apply per-identity and per-network adaptive rate limits.", verification: "Rate limit deployed; awaiting verification." },
  { id: "DEMO-VULN-2026-009", title: "Stale dependency with known deserialization weakness", assetId: "production-api-01", severity: "medium", riskScore: 6.1, daysAgo: 20, status: "in-progress", description: "A third-party serialization library is several releases behind the maintained line.", components: ["serialization-lib"], impact: "Crafted payloads could trigger unsafe object construction.", remediation: "Upgrade to the maintained release and add input type allowlisting.", verification: "Upgrade scheduled for next release window." },
  { id: "DEMO-VULN-2026-010", title: "Audit log retention below policy", assetId: "monitoring-node-01", severity: "low", riskScore: 3.4, daysAgo: 25, status: "open", description: "Log retention is 30 days while policy requires 90.", components: ["log-retention"], impact: "Reduced forensic visibility for older incidents.", remediation: "Extend retention and archive to cold storage.", verification: "Not yet scheduled." },
  { id: "DEMO-VULN-2026-011", title: "Backup encryption key shared across environments", assetId: "database-primary-01", severity: "medium", riskScore: 5.9, daysAgo: 18, status: "verified", description: "A single key protected backups in multiple environments.", components: ["backup-keys"], impact: "Compromise in one environment weakens backup confidentiality in another.", remediation: "Issue per-environment keys.", verification: "Verified closed (simulated)." },
  { id: "DEMO-VULN-2026-012", title: "Webhook signature validation optional", assetId: "payment-gateway-01", severity: "low", riskScore: 3.9, daysAgo: 16, status: "verified", description: "Inbound webhook signatures were accepted when absent.", components: ["webhook-handler"], impact: "Spoofed callbacks could trigger status changes.", remediation: "Reject unsigned callbacks.", verification: "Verified closed (simulated)." },
];

export const DEMO_VULNERABILITIES: Vulnerability[] = vulnSeeds.map(({ daysAgo, ...v }) => ({
  ...v,
  detectedAt: minutesBefore(SIM_EPOCH, daysAgo * 1440 + 37),
}));

/* ------------------------------- Incidents ------------------------------- */

export const DEMO_INCIDENTS: Incident[] = [
  {
    id: "INC-2041",
    title: "Suspicious privilege escalation detected on production-api-01",
    severity: "critical",
    assetId: "production-api-01",
    detectedAt: ago(11),
    assignedAgent: "investigator",
    status: "containment-pending",
    summary:
      "A service account on production-api-01 was added to an administrative group outside any approved change window, immediately after anomalous token use from an unfamiliar network.",
    affectedAssets: ["production-api-01", "auth-service-02"],
    involvedAgents: ["sentinel", "investigator", "oracle", "command", "guardian"],
    timeline: [
      { time: ago(11), actor: "sentinel", text: "Detected administrative group modification for svc-api-runtime. Anomaly score 0.91." },
      { time: ago(9), actor: "command", text: "Opened INC-2041, escalated to Critical, assigned Investigator." },
      { time: ago(6), actor: "investigator", text: "Correlated group change with service-account token replay on auth-service-02 four minutes earlier." },
      { time: ago(4), actor: "oracle", text: "Source network matched a simulated indicator set for credential replay (feed degraded, cached data)." },
      { time: ago(2), actor: "guardian", text: "Drafted containment: revoke svc-api-runtime sessions and restore baseline group membership." },
      { time: ago(1), actor: "command", text: "Containment requires human approval. Awaiting decision." },
    ],
    evidence: [
      { label: "Group membership change", detail: "svc-api-runtime added to local administrators group", source: "Host audit log (simulated)" },
      { label: "Token replay", detail: "Same session token used from two networks within 90 seconds", source: "auth-service-02 telemetry" },
      { label: "No change ticket", detail: "No approved change window or ticket matches the modification", source: "Change registry (simulated)" },
    ],
    findings: [
      "The privilege change is not explained by any approved change (confidence 93%).",
      "Token replay precedes the change by 4 minutes, consistent with credential misuse (confidence 86%).",
      "No evidence of data access beyond the API host so far (confidence 71%).",
    ],
    recommendedResponse:
      "Revoke active sessions for svc-api-runtime, restore baseline group membership and require re-issuance of the service credential. SIMULATED: no real action is executed.",
    approval: "pending",
    audit: [
      { time: ago(9), actor: "command", text: "Incident opened and assigned" },
      { time: ago(2), actor: "guardian", text: "Containment proposal submitted for approval" },
    ],
  },
  {
    id: "INC-2043",
    title: "Unusual API enumeration pattern on worker-cluster-01",
    severity: "high",
    assetId: "worker-cluster-01",
    detectedAt: ago(24),
    assignedAgent: "sentinel",
    status: "investigating",
    summary: "A burst of sequential requests against the metrics listener suggests automated enumeration of internal endpoints.",
    affectedAssets: ["worker-cluster-01"],
    involvedAgents: ["pathfinder", "sentinel", "vulncore"],
    timeline: [
      { time: ago(24), actor: "pathfinder", text: "Detected new listener on worker-cluster-01:9090." },
      { time: ago(21), actor: "sentinel", text: "Observed 340 sequential requests from a single address." },
      { time: ago(17), actor: "vulncore", text: "Linked exposure to DEMO-VULN-2026-007." },
    ],
    evidence: [{ label: "Request burst", detail: "340 requests in 52 seconds to /metrics and /debug paths", source: "Network telemetry (simulated)" }],
    findings: ["Enumeration targets the unauthenticated metrics listener (confidence 88%)."],
    recommendedResponse: "Restrict the listener to loopback and apply a network policy. Low risk, eligible for pre-approved handling.",
    approval: "not-required",
    audit: [{ time: ago(21), actor: "sentinel", text: "Assigned to Sentinel for continued observation" }],
  },
  {
    id: "INC-2044",
    title: "Abnormal query volume against database-primary-01",
    severity: "medium",
    assetId: "database-primary-01",
    detectedAt: ago(7),
    assignedAgent: "sentinel",
    status: "detected",
    summary: "Read volume from the worker tier is 3.1x the rolling baseline for this hour.",
    affectedAssets: ["database-primary-01", "worker-cluster-01"],
    involvedAgents: ["sentinel", "command"],
    timeline: [{ time: ago(7), actor: "sentinel", text: "Read volume exceeded baseline by 3.1x." }],
    evidence: [{ label: "Query volume", detail: "3.1x baseline, concentrated in export tables", source: "monitoring-node-01" }],
    findings: ["Possibly legitimate export job; no corroborating signals yet (confidence 54%)."],
    recommendedResponse: "Continue observation. Ask Investigator to compare against the job schedule.",
    approval: "not-required",
    audit: [{ time: ago(7), actor: "sentinel", text: "Incident created" }],
  },
  {
    id: "INC-2038",
    title: "Credential stuffing campaign against auth-service-02",
    severity: "high",
    assetId: "auth-service-02",
    detectedAt: ago(95),
    assignedAgent: "guardian",
    status: "contained",
    summary: "A distributed login campaign produced 214 failed attempts and 2 successful logins using reused credentials.",
    affectedAssets: ["auth-service-02"],
    involvedAgents: ["sentinel", "investigator", "oracle", "guardian", "command"],
    timeline: [
      { time: ago(95), actor: "sentinel", text: "Detected distributed failed-login pattern across 9 networks." },
      { time: ago(88), actor: "investigator", text: "Identified 2 accounts with successful logins from flagged networks." },
      { time: ago(70), actor: "guardian", text: "Proposed session revocation for 2 accounts." },
      { time: ago(66), actor: "user", text: "Approved session revocation (simulated)." },
      { time: ago(65), actor: "guardian", text: "Sessions revoked and step-up enforced (simulated)." },
    ],
    evidence: [{ label: "Failed logins", detail: "214 failures, 9 source networks, 14 minute window", source: "auth-service-02 telemetry" }],
    findings: ["Credentials were reused from an unrelated external breach corpus (confidence 82%)."],
    recommendedResponse: "Enforce adaptive rate limiting (see DEMO-VULN-2026-008).",
    approval: "approved",
    audit: [{ time: ago(66), actor: "user", text: "Containment approved" }],
  },
  {
    id: "INC-2036",
    title: "Exposed configuration endpoint on payment-gateway-01",
    severity: "medium",
    assetId: "payment-gateway-01",
    detectedAt: ago(310),
    assignedAgent: "recovery",
    status: "resolved",
    summary: "A debug configuration endpoint was reachable without authentication.",
    affectedAssets: ["payment-gateway-01"],
    involvedAgents: ["pathfinder", "vulncore", "guardian", "recovery"],
    timeline: [
      { time: ago(310), actor: "pathfinder", text: "Discovered configuration endpoint." },
      { time: ago(290), actor: "guardian", text: "Endpoint disabled via approved change (simulated)." },
      { time: ago(48), actor: "recovery", text: "Verified closed. Incident resolved." },
    ],
    evidence: [{ label: "Endpoint probe", detail: "HTTP 200 on /debug/config prior to fix", source: "Pathfinder scan (simulated)" }],
    findings: ["No evidence of external access prior to closure (confidence 90%)."],
    recommendedResponse: "None. Resolved.",
    approval: "approved",
    audit: [{ time: ago(48), actor: "recovery", text: "Resolved after verification" }],
  },
  {
    id: "INC-2033",
    title: "Malware indicator on monitoring-node-01 (false positive)",
    severity: "low",
    assetId: "monitoring-node-01",
    detectedAt: ago(520),
    assignedAgent: "investigator",
    status: "resolved",
    summary: "A signature match was traced to a benign diagnostic binary.",
    affectedAssets: ["monitoring-node-01"],
    involvedAgents: ["sentinel", "investigator", "oracle"],
    timeline: [
      { time: ago(520), actor: "sentinel", text: "Signature match raised." },
      { time: ago(505), actor: "investigator", text: "Binary identified as vendor diagnostic tool. Closed as false positive." },
    ],
    evidence: [{ label: "File hash", detail: "Matches vendor-signed diagnostic utility", source: "Host inventory (simulated)" }],
    findings: ["Benign (confidence 96%)."],
    recommendedResponse: "Add allowlist entry via Sentinel tuning proposal.",
    approval: "not-required",
    audit: [{ time: ago(505), actor: "investigator", text: "Closed as false positive" }],
  },
];

/* ------------------------------ Baselines ------------------------------- */

/** Prior-period values used to compute trend deltas. Purely simulated. */
export const METRIC_BASELINES = {
  threats: 49,
  incidents: 3,
  assets: 6,
  agents: 7,
  vulnerabilities: 11,
  contained: 38,
};

/* -------------------------------- Audit --------------------------------- */

type AuditSeed = Omit<AuditEvent, "id" | "timestamp"> & { m: number };
const auditSeeds: AuditSeed[] = [
  { m: 1, actor: "Guardian", actorType: "agent", category: "response", action: "Drafted containment proposal", target: "INC-2041", outcome: "pending", details: "Revoke svc-api-runtime sessions and restore baseline group membership. Awaiting human approval. Simulated." },
  { m: 2, actor: "Oracle", actorType: "agent", category: "agent-activity", action: "Indicator feed sync fell back to cache", target: "threat-intel-feed", outcome: "success", details: "Feed timeout, cached indicators in use. Agent marked Degraded." },
  { m: 3, actor: "AEGIS Command", actorType: "agent", category: "agent-activity", action: "Delegated investigation", target: "INC-2041", outcome: "success", details: "Task assigned to Investigator." },
  { m: 5, actor: "Sentinel", actorType: "agent", category: "security-event", action: "Raised privilege escalation event", target: "production-api-01", outcome: "success", details: "Anomaly score 0.91 on administrative group modification." },
  { m: 8, actor: "Sentinel", actorType: "agent", category: "security-event", action: "Raised token replay event", target: "auth-service-02", outcome: "success", details: "Same token used from two networks within 90 seconds." },
  { m: 9, actor: "Pathfinder", actorType: "agent", category: "agent-activity", action: "Discovered listener", target: "worker-cluster-01:9090", outcome: "success", details: "Unauthenticated metrics listener." },
  { m: 12, actor: "Recovery", actorType: "agent", category: "response", action: "Verified remediation", target: "DEMO-VULN-2026-003", outcome: "simulated", details: "TLS profile verified (simulated check)." },
  { m: 17, actor: "Analyst (demo user)", actorType: "user", category: "user-action", action: "Opened incident", target: "INC-2038", outcome: "success", details: "Viewed incident detail." },
  { m: 22, actor: "Guardian", actorType: "agent", category: "response", action: "Rolled back temporary rate limit", target: "auth-service-02", outcome: "simulated", details: "Rate limit removed after campaign ended. Simulated." },
  { m: 30, actor: "Admin (demo user)", actorType: "user", category: "config-change", action: "Updated detection threshold proposal", target: "Sentinel", outcome: "success", details: "Raised anomaly alert threshold from 0.80 to 0.85 for staging-class assets." },
  { m: 48, actor: "Recovery", actorType: "agent", category: "response", action: "Resolved incident", target: "INC-2036", outcome: "success", details: "Verification complete." },
  { m: 66, actor: "Analyst (demo user)", actorType: "user", category: "approval", action: "Approved session revocation", target: "INC-2038", outcome: "simulated", details: "Approved for 2 accounts. Simulated action." },
  { m: 70, actor: "Guardian", actorType: "agent", category: "approval", action: "Requested approval", target: "INC-2038", outcome: "success", details: "Session revocation proposal." },
  { m: 95, actor: "Sentinel", actorType: "agent", category: "security-event", action: "Raised credential abuse event", target: "auth-service-02", outcome: "success", details: "214 failed logins across 9 networks." },
  { m: 130, actor: "Admin (demo user)", actorType: "user", category: "config-change", action: "Changed approval policy", target: "Policy: sensitive-actions", outcome: "success", details: "Required explicit approval for all session revocation actions." },
  { m: 180, actor: "System", actorType: "system", category: "config-change", action: "Started simulated telemetry", target: "AEGIS DEMO LAB", outcome: "success", details: "Deterministic simulation engine initialised." },
  { m: 240, actor: "AEGIS Command", actorType: "agent", category: "agent-activity", action: "Rebalanced scan priority", target: "Sentinel", outcome: "success", details: "Production tier prioritized." },
  { m: 310, actor: "Pathfinder", actorType: "agent", category: "security-event", action: "Discovered exposed endpoint", target: "payment-gateway-01", outcome: "success", details: "Debug configuration endpoint." },
];

export const DEMO_AUDIT: AuditEvent[] = auditSeeds.map(({ m, ...a }, i) => ({
  ...a,
  id: `AUD-${9000 - i}`,
  timestamp: ago(m),
}));

export const DEMO_NOTIFICATIONS: AppNotification[] = [
  { id: "N-1", time: ago(2), title: "Approval needed: INC-2041", body: "Guardian proposed simulated containment for production-api-01.", severity: "critical", read: false, link: { kind: "incident", id: "INC-2041" } },
  { id: "N-2", time: ago(6), title: "Oracle degraded", body: "Threat intelligence feed delayed; cached indicators in use.", severity: "medium", read: false, link: { kind: "agent", id: "oracle" } },
  { id: "N-3", time: ago(9), title: "New exposure: DEMO-VULN-2026-007", body: "Unauthenticated metrics listener on worker-cluster-01.", severity: "high", read: false, link: { kind: "vulnerability", id: "DEMO-VULN-2026-007" } },
  { id: "N-4", time: ago(12), title: "Remediation verified", body: "DEMO-VULN-2026-003 confirmed closed by Recovery.", severity: "info", read: true, link: { kind: "vulnerability", id: "DEMO-VULN-2026-003" } },
];

export interface ThreatIndicator {
  id: string;
  type: "Network address" | "Account pattern" | "Behavior" | "File hash";
  value: string;
  confidence: number;
  firstSeen: string;
  relatedIncident?: string;
  note: string;
}

/** Fictional indicators. Addresses use documentation-reserved ranges (RFC 5737). */
export const DEMO_INDICATORS: ThreatIndicator[] = [
  { id: "IOC-01", type: "Network address", value: "198.51.100.23", confidence: 88, firstSeen: ago(240), relatedIncident: "INC-2041", note: "Source of token replay against auth-service-02." },
  { id: "IOC-02", type: "Network address", value: "203.0.113.77", confidence: 81, firstSeen: ago(130), relatedIncident: "INC-2038", note: "One of 9 credential stuffing sources." },
  { id: "IOC-03", type: "Account pattern", value: "Sequential logins across 160 identities", confidence: 84, firstSeen: ago(100), relatedIncident: "INC-2038", note: "Low-and-slow distributed attempt signature." },
  { id: "IOC-04", type: "Behavior", value: "Admin group change without change ticket", confidence: 93, firstSeen: ago(11), relatedIncident: "INC-2041", note: "Matches privilege escalation playbook." },
  { id: "IOC-05", type: "Behavior", value: "Sequential requests to diagnostic paths", confidence: 77, firstSeen: ago(24), relatedIncident: "INC-2043", note: "Automated enumeration signature." },
  { id: "IOC-06", type: "File hash", value: "9f2c...e41a (demo)", confidence: 42, firstSeen: ago(520), relatedIncident: "INC-2033", note: "Later classified as benign diagnostic tool." },
];

export const AGENT_LABEL_BY_ID: Record<AgentId, string> = Object.fromEntries(
  DEMO_AGENTS.map((a) => [a.id, a.name]),
) as Record<AgentId, string>;
