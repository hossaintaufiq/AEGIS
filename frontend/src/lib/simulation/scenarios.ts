import type { SimulationScenario } from "@/types";

/**
 * Deterministic scenario scripts. Each step fires a fixed number of ticks after the previous
 * one, so a replay always produces the identical sequence. Nothing here touches real systems.
 */
export const SCENARIOS: SimulationScenario[] = [
  {
    id: "credential-abuse",
    code: "A",
    title: "Credential Abuse",
    tagline: "Unusual authentication activity to recommended session revocation.",
    intro:
      "Simulated scenario. A distributed login campaign targets auth-service-02. Watch Sentinel detect the pattern, Investigator identify the compromised sessions and Guardian propose session revocation, which requires your approval.",
    agentsInvolved: ["sentinel", "oracle", "investigator", "command", "guardian", "recovery"],
    incident: {
      title: "Simulated: distributed credential abuse against auth-service-02",
      severity: "high",
      assetId: "auth-service-02",
      summary: "Scripted scenario. Elevated failed authentications followed by successful logins from flagged networks.",
      recommendedResponse: "Revoke active sessions for 2 affected accounts and enforce step-up authentication. SIMULATED.",
    },
    steps: [
      { delay: 1, actor: "sentinel", log: "Failed-login rate on auth-service-02 is 14x baseline.", agentStates: { sentinel: { status: "analyzing", task: "Scoring authentication failure spike" } }, event: { category: "Credential Abuse", assetId: "auth-service-02", severity: "medium", source: "sentinel", summary: "Failed-login rate 14x baseline on auth-service-02" } },
      { delay: 3, actor: "sentinel", log: "Pattern spans 9 source networks and 160 identities. Raising severity to High.", event: { category: "Credential Abuse", assetId: "auth-service-02", severity: "high", source: "sentinel", summary: "Distributed credential stuffing pattern, 9 networks, 160 identities" }, evidence: { label: "Failure distribution", detail: "214 failures across 9 networks within 14 minutes", source: "auth-service-02 telemetry" } },
      { delay: 3, actor: "command", log: "Opened incident and assigned Investigator. Oracle asked for source enrichment.", agentStates: { command: { status: "operational", task: "Coordinating credential abuse response" }, investigator: { status: "investigating", task: "Identifying successful logins from flagged networks" }, oracle: { status: "analyzing", task: "Enriching source networks" } } },
      { delay: 3, actor: "oracle", log: "6 of 9 source networks match a simulated known-abuse indicator set.", evidence: { label: "Indicator match", detail: "6/9 networks present in simulated indicator set", source: "Oracle (demo intelligence)" } },
      { delay: 3, actor: "investigator", log: "2 accounts show successful logins from flagged networks. Both reused credentials.", event: { category: "Unauthorized Access", assetId: "auth-service-02", severity: "high", source: "investigator", summary: "2 accounts authenticated successfully from flagged networks" }, evidence: { label: "Successful logins", detail: "2 accounts, first success 41 seconds after first failure", source: "auth-service-02 telemetry" } },
      { delay: 3, actor: "command", log: "Reasoning summary ready.", reasoning: "High-volume failures from indicator-matched networks, followed by two successes on reused credentials, indicate genuine account compromise rather than benign user error. Containment is warranted but session revocation affects live users, so policy requires human approval.", agentStates: { guardian: { status: "responding", task: "Drafting session revocation proposal" } } },
      {
        delay: 3,
        actor: "guardian",
        log: "Proposed session revocation for 2 accounts. Waiting for approval.",
        agentStates: { guardian: { status: "responding", task: "Awaiting human approval" } },
        gate: { title: "Revoke sessions for 2 accounts", action: "Revoke active sessions and require step-up authentication for 2 flagged accounts on auth-service-02.", risk: "Two legitimate users may be signed out. No data is modified.", blastRadius: "2 accounts, auth-service-02 only", rollback: "Sessions can be re-established by the user after step-up." },
      },
    ],
    outcomeApproved: {
      headline: "Sessions revoked and step-up enforced (simulated). Threat contained.",
      metrics: [{ label: "Time to detect", value: "4s" }, { label: "Time to propose response", value: "19s" }, { label: "Accounts protected", value: "2" }, { label: "Agents involved", value: "6" }],
      actions: ["Revoked sessions for 2 accounts (simulated)", "Enforced step-up authentication", "Recovery verified no further successful logins from flagged networks"],
      recommendations: ["Deploy adaptive rate limiting on the token endpoint (DEMO-VULN-2026-008)", "Notify the 2 account owners to reset credentials"],
    },
    outcomeRejected: {
      headline: "Containment rejected by operator. Incident remains open for manual handling.",
      metrics: [{ label: "Time to detect", value: "4s" }, { label: "Time to propose response", value: "19s" }, { label: "Accounts at risk", value: "2" }, { label: "Agents involved", value: "6" }],
      actions: ["Containment not executed", "Guardian recorded the decision in the audit log", "Investigator continues passive monitoring"],
      recommendations: ["Reassess the proposal if further successful logins appear", "Consider adaptive rate limiting to reduce exposure"],
    },
  },
  {
    id: "vulnerability-exposure",
    code: "B",
    title: "Vulnerability Exposure",
    tagline: "Exposed vulnerable service to a proposed remediation workflow.",
    intro:
      "Simulated scenario. A new listener appears on worker-cluster-01. Pathfinder discovers it, VulnCore assesses the exposure, and Guardian proposes a network restriction that you approve before Recovery verifies it.",
    agentsInvolved: ["pathfinder", "vulncore", "command", "guardian", "recovery", "oracle"],
    incident: {
      title: "Simulated: exposed diagnostic service on worker-cluster-01",
      severity: "high",
      assetId: "worker-cluster-01",
      summary: "Scripted scenario. An unauthenticated diagnostic service is reachable from the application subnet.",
      recommendedResponse: "Restrict the listener to loopback via network policy, then verify. SIMULATED.",
    },
    steps: [
      { delay: 1, actor: "pathfinder", log: "New listener discovered on worker-cluster-01 port 9090.", agentStates: { pathfinder: { status: "analyzing", task: "Fingerprinting new listener" } }, event: { category: "Configuration Exposure", assetId: "worker-cluster-01", severity: "medium", source: "pathfinder", summary: "New diagnostic listener on worker-cluster-01:9090" } },
      { delay: 3, actor: "pathfinder", log: "Listener is reachable from the entire application subnet and requires no authentication.", evidence: { label: "Reachability", detail: "Reachable from 10.20.1.0/24, no authentication challenge", source: "Pathfinder probe (simulated)" } },
      { delay: 3, actor: "vulncore", log: "Assessment started. Service exposes job metadata and internal topology.", agentStates: { vulncore: { status: "analyzing", task: "Scoring exposure of worker-cluster-01:9090" } }, event: { category: "Configuration Exposure", assetId: "worker-cluster-01", severity: "high", source: "vulncore", summary: "Unauthenticated diagnostic service exposes internal job metadata" } },
      { delay: 3, actor: "vulncore", log: "Risk score 8.9. Matches DEMO-VULN-2026-007.", evidence: { label: "Risk score", detail: "8.9 / 10. High reachability, moderate data sensitivity", source: "VulnCore model (demo)" } },
      { delay: 3, actor: "command", log: "Reasoning summary ready.", reasoning: "The service is reachable by every host in the application tier and discloses internal topology, which materially assists lateral movement. The fix is low-complexity but changes network policy on a production cluster, so it must be approved.", agentStates: { command: { status: "operational", task: "Evaluating remediation options" }, guardian: { status: "responding", task: "Drafting network restriction" } } },
      {
        delay: 3,
        actor: "guardian",
        log: "Proposed a network policy restricting the listener to loopback. Waiting for approval.",
        agentStates: { guardian: { status: "responding", task: "Awaiting human approval" } },
        gate: { title: "Restrict diagnostic listener to loopback", action: "Apply a network policy on worker-cluster-01 so port 9090 accepts only local connections.", risk: "Dashboards that scrape the endpoint remotely will lose access.", blastRadius: "worker-cluster-01 port 9090", rollback: "Remove the policy to restore previous behavior." },
      },
    ],
    outcomeApproved: {
      headline: "Network policy applied and verified (simulated). Exposure closed.",
      metrics: [{ label: "Time to discover", value: "1s" }, { label: "Time to propose fix", value: "16s" }, { label: "Risk score reduced", value: "8.9 to 1.2" }, { label: "Agents involved", value: "6" }],
      actions: ["Applied loopback-only network policy (simulated)", "Recovery re-probed the listener from the application subnet: connection refused", "DEMO-VULN-2026-007 marked pending verification"],
      recommendations: ["Add the listener type to Pathfinder's baseline so future exposures raise immediately", "Move monitoring scrapes to an authenticated channel"],
    },
    outcomeRejected: {
      headline: "Remediation rejected by operator. Exposure remains open and tracked.",
      metrics: [{ label: "Time to discover", value: "1s" }, { label: "Time to propose fix", value: "16s" }, { label: "Residual risk", value: "8.9" }, { label: "Agents involved", value: "6" }],
      actions: ["No change applied", "Exposure remains tracked as DEMO-VULN-2026-007", "Decision recorded in the audit log"],
      recommendations: ["Schedule remediation in the next maintenance window"],
    },
  },
  {
    id: "privilege-escalation",
    code: "C",
    title: "Suspicious Privilege Escalation",
    tagline: "Multi-agent correlation to a proposed containment decision.",
    intro:
      "Simulated scenario. Privileges change on production-api-01 outside any approved window. Sentinel, Investigator and Oracle correlate the signals, and Guardian proposes containment that requires your approval.",
    agentsInvolved: ["sentinel", "investigator", "oracle", "command", "guardian", "recovery"],
    incident: {
      title: "Simulated: suspicious privilege escalation on production-api-01",
      severity: "critical",
      assetId: "production-api-01",
      summary: "Scripted scenario. Administrative group change preceded by token replay.",
      recommendedResponse: "Revoke sessions for svc-api-runtime and restore baseline group membership. SIMULATED.",
    },
    steps: [
      { delay: 1, actor: "sentinel", log: "Service account svc-api-runtime added to administrative group on production-api-01.", agentStates: { sentinel: { status: "analyzing", task: "Scoring privilege change" } }, event: { category: "Privilege Escalation", assetId: "production-api-01", severity: "critical", source: "sentinel", summary: "svc-api-runtime added to administrative group outside change window" }, evidence: { label: "Group change", detail: "svc-api-runtime added to local administrators", source: "Host audit log (simulated)" } },
      { delay: 3, actor: "command", log: "Escalated to Critical. Investigator assigned; Oracle asked to enrich.", agentStates: { command: { status: "operational", task: "Coordinating privilege escalation response" }, investigator: { status: "investigating", task: "Correlating auth and host activity" }, oracle: { status: "analyzing", task: "Enriching source network" } } },
      { delay: 3, actor: "investigator", log: "Same service token was used from two networks 4 minutes before the change.", event: { category: "Credential Abuse", assetId: "auth-service-02", severity: "high", source: "investigator", summary: "Service token replay from second network before privilege change" }, evidence: { label: "Token replay", detail: "One token, two source networks, 90 seconds apart", source: "auth-service-02 telemetry" } },
      { delay: 3, actor: "oracle", log: "Second network matches a simulated credential-replay indicator.", evidence: { label: "Indicator match", detail: "Source network present in simulated replay indicator set", source: "Oracle (demo intelligence)" } },
      { delay: 3, actor: "investigator", log: "No change ticket or approved window matches the modification.", evidence: { label: "Change registry", detail: "0 matching approved changes", source: "Change registry (simulated)" } },
      { delay: 3, actor: "command", log: "Reasoning summary ready.", reasoning: "Three independent signals agree: token replay, an unapproved privilege change and an indicator match. Together they raise confidence to 93% that this is credential misuse and not a routine change. Containment limits further privilege use, but revoking a production service account may briefly interrupt API traffic, so approval is required.", agentStates: { guardian: { status: "responding", task: "Drafting containment proposal" } } },
      {
        delay: 3,
        actor: "guardian",
        log: "Proposed containment for svc-api-runtime. Waiting for approval.",
        agentStates: { guardian: { status: "responding", task: "Awaiting human approval" } },
        gate: { title: "Contain svc-api-runtime on production-api-01", action: "Revoke active sessions for svc-api-runtime, restore baseline group membership and require credential re-issuance.", risk: "Brief interruption of API requests that rely on this service account.", blastRadius: "production-api-01, 1 service account", rollback: "Re-issue the credential and restore group membership from the saved baseline." },
      },
    ],
    outcomeApproved: {
      headline: "Containment applied and verified (simulated). Privilege escalation contained.",
      metrics: [{ label: "Time to detect", value: "1s" }, { label: "Time to propose containment", value: "16s" }, { label: "Confidence", value: "93%" }, { label: "Agents involved", value: "6" }],
      actions: ["Revoked svc-api-runtime sessions (simulated)", "Restored baseline group membership", "Recovery confirmed no further privileged activity"],
      recommendations: ["Apply least-privilege binding (DEMO-VULN-2026-001)", "Bind session tokens to client context (DEMO-VULN-2026-002)"],
    },
    outcomeRejected: {
      headline: "Containment rejected by operator. Incident stays open with elevated monitoring.",
      metrics: [{ label: "Time to detect", value: "1s" }, { label: "Time to propose containment", value: "16s" }, { label: "Confidence", value: "93%" }, { label: "Agents involved", value: "6" }],
      actions: ["No containment executed", "Investigator increased monitoring on svc-api-runtime", "Decision recorded in the audit log"],
      recommendations: ["Revisit containment if further privileged activity is observed"],
    },
  },
];

export function getScenario(id: string): SimulationScenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}
