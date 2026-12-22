import type { ActionKind, AgentKey, Severity } from "@/domain/schemas";
import type { ScenarioId } from "@/domain/sim";

type IncStatus = "new" | "triaging" | "investigating" | "awaiting_approval" | "contained" | "resolved" | "false_positive";

/** What a step can do. The engine implements these against the shared dataset. */
export interface StepApi {
  event(type: string, severity: Severity, outcome: string, actor: string, ip: string): string;
  evidence(kind: string, summary: string, eventIds?: string[], confidence?: number): string;
  narrate(text: string, evidenceIds: string[]): void;
  hypothesis(title: string, likelihood: number, supporting: string[], contradicting: string[], verdict: "leading" | "plausible" | "ruled_out"): void;
  run(agent: AgentKey, summary: string, confidence: number, tools: string[], deniedTool?: string): void;
  setIncident(patch: { status?: IncStatus; confidence?: number; uncertain?: boolean; uncertainty?: string }): void;
  proposeAction(kind: ActionKind, target: string, opts: { risk: "low" | "medium" | "high"; blast: string; rollback: string; reason: string; forceApprovals?: 2 }): void;
  closeVuln(): void;
  asset: { name: string; ip: string };
  identity: string;
  attackerIp: string;
}

export type Branch = "approved" | "rejected" | "closed";

export interface Step {
  at: number;
  agent: AgentKey;
  text: string;
  run?: (api: StepApi) => void;
  /** Pause here until a person acts for real. */
  gate?: "approval" | "close";
  /** Only runs on this ending. */
  branch?: Branch;
}

export interface ScenarioDef {
  id: ScenarioId;
  title: string;
  blurb: string;
  teaches: string;
  severity: Severity;
  category: string;
  twoApprovers?: boolean;
  incidentTitle: (asset: string) => string;
  summary: (identity: string, asset: string, ip: string) => string;
  steps: Step[];
}

const report: Step = { at: 70, agent: "command", text: "Command writes the incident report." };

export const SCENARIOS: ScenarioDef[] = [
  {
    id: "credential-abuse", title: "Credential abuse", severity: "high", category: "Credential abuse",
    blurb: "A burst of failed logins, then a success from a device nobody has seen before.",
    teaches: "Evidence-linked reasoning, one human approval, verified containment.",
    incidentTitle: (a) => `Credential stuffing and account takeover on ${a}`,
    summary: (id, a, ip) => `Many failed logins from ${ip} were followed by a successful login for ${id} on ${a} from a new device.`,
    steps: [
      { at: 0, agent: "sentinel", text: "Sentinel sees 40 failed logins from one address in under two minutes.", run: (s) => { const e = [s.event("login_failed", "medium", "failure", s.identity, s.attackerIp), s.event("login_failed", "medium", "failure", "multiple accounts", s.attackerIp)]; s.evidence("Authentication burst", `40 failed logins against ${s.asset.name} from ${s.attackerIp} across many accounts in two minutes.`, e, 78); s.setIncident({ status: "new" }); } },
      { at: 8, agent: "sentinel", text: "A login from the same address then succeeds on a device never seen before.", run: (s) => { const e = s.event("login_success", "high", "success", s.identity, s.attackerIp); s.evidence("New device login", `${s.identity} signed in from ${s.attackerIp}, a device never seen for this account.`, [e], 71); s.setIncident({ status: "triaging", confidence: 71 }); } },
      { at: 16, agent: "pathfinder", text: "Pathfinder confirms the asset holds customer data and is internet-facing.", run: (s) => s.run("pathfinder", `${s.asset.name} is customer-facing and holds personal data. A takeover here has real impact.`, 90, ["read_inventory", "check_exposure"]) },
      { at: 24, agent: "oracle", text: "Oracle checks the address against a simulated reputation feed.", run: (s) => { s.evidence("Threat intelligence", `${s.attackerIp} appears in a simulated reputation feed (medium source quality). Fictional demo intelligence.`, [], 58); s.run("oracle", "Flagged for credential attacks. Source quality is medium, so this raises suspicion but is not proof.", 58, ["lookup_indicator", "reputation_check"]); } },
      { at: 34, agent: "investigator", text: "Investigator compares two explanations and weighs the evidence.", run: (s) => { const ev = s.evidence("Account change", `The email address for ${s.identity} was changed minutes after the new login, a common takeover step.`, [], 74); s.narrate("Many accounts were tried from one address in a short window, which matches credential stuffing.", []); s.narrate("One account succeeded from a device never seen before.", []); s.narrate("The email address was changed shortly after, a common account takeover step.", [ev]); s.hypothesis("Account takeover through reused credentials", 84, [ev], [], "leading"); s.hypothesis("The customer is traveling and changed devices", 16, [], [ev], "ruled_out"); s.run("investigator", "Takeover is far more likely than ordinary travel. The email change is the deciding evidence.", 84, ["query_events", "correlate", "build_timeline"]); s.setIncident({ status: "investigating", confidence: 84, uncertainty: "Cannot confirm the person behind the new device. No data access beyond the account profile has been observed." }); } },
      { at: 46, agent: "guardian", gate: "approval", text: "Guardian proposes revoking the session. Policy says a person must approve it.", run: (s) => { s.run("guardian", "Proposing to end the attacker's session. One identity affected, easily reversed.", 88, ["read_policy", "propose_action", "request_approval"], "execute_action"); s.proposeAction("revoke_session", s.identity, { risk: "low", blast: "One identity. Their active sessions end.", rollback: "Undo from the incident page. The change is reversed within one minute.", reason: "A takeover is likely. Ending the session stops the attacker while the owner is contacted." }); s.setIncident({ status: "awaiting_approval" }); } },
      { at: 58, agent: "guardian", branch: "approved", text: "Approved. Guardian runs the action. Nothing real changes: this is simulated.", run: (s) => s.setIncident({ status: "contained" }) },
      { at: 66, agent: "recovery", branch: "approved", text: "Recovery verifies the attacker no longer has access.", run: (s) => { s.run("recovery", "Verified: the session is gone and no further logins came from the address.", 93, ["verify_action", "check_health"]); s.setIncident({ status: "resolved", confidence: 93 }); } },
      { at: 58, agent: "investigator", branch: "rejected", text: "Rejected. AEGIS stops and hands the incident back to a person.", run: (s) => { s.run("investigator", "The approver rejected containment. No action was taken. The incident stays open for manual review.", 60, ["build_timeline"]); s.setIncident({ status: "investigating" }); } },
      report,
    ],
  },
  {
    id: "privilege-escalation", title: "Privilege escalation", severity: "critical", category: "Privilege escalation", twoApprovers: true,
    blurb: "A service account is granted administrator rights outside any change window.",
    teaches: "The two-approver rule: two different people, and never the requester.",
    incidentTitle: (a) => `Unexpected administrator grant on ${a}`,
    summary: (id, a) => `${id} was granted administrator rights on ${a} outside the change window, then listed secrets.`,
    steps: [
      { at: 0, agent: "sentinel", text: "Sentinel sees a role change: a service account becomes administrator.", run: (s) => { const e = s.event("role_granted", "high", "success", s.identity, s.attackerIp); s.evidence("Role change", `${s.identity} was granted administrator on ${s.asset.name}. No change ticket exists for this window.`, [e], 80); s.setIncident({ status: "new", confidence: 80 }); } },
      { at: 9, agent: "sentinel", text: "The new administrator immediately lists stored secrets.", run: (s) => { const e = s.event("secrets_listed", "critical", "success", s.identity, s.attackerIp); s.evidence("Secret enumeration", `${s.identity} listed every stored secret 40 seconds after the grant.`, [e], 86); s.setIncident({ status: "triaging" }); } },
      { at: 18, agent: "pathfinder", text: "Pathfinder maps what this account can now reach.", run: (s) => s.run("pathfinder", `${s.asset.name} is a high-value asset. Administrator here reaches the production database and key store.`, 92, ["map_dependencies", "check_exposure"]) },
      { at: 28, agent: "investigator", text: "Investigator checks whether a planned change explains it.", run: (s) => { const ev = s.evidence("Change calendar", "No approved change covers this account or window. The requester field of the grant is empty.", [], 81); s.narrate("A service account became administrator with no approved change.", [ev]); s.narrate("It listed every secret within a minute, which is not normal for this account.", []); s.hypothesis("Stolen service credentials used to escalate", 79, [ev], [], "leading"); s.hypothesis("An unlogged planned maintenance task", 21, [], [ev], "plausible"); s.run("investigator", "A maintenance explanation is possible but nothing supports it.", 79, ["query_events", "correlate", "read_identity_logs"]); s.setIncident({ status: "investigating", confidence: 79, uncertainty: "Cannot rule out an undocumented maintenance task. The account owner has not been reached." }); } },
      { at: 40, agent: "guardian", gate: "approval", text: "Guardian proposes disabling the account. High impact, so policy needs TWO approvers.", run: (s) => { s.run("guardian", "Proposing to disable the account. High impact: it may break integrations that use it.", 84, ["read_policy", "propose_action", "request_approval"], "execute_action"); s.proposeAction("disable_account", s.identity, { risk: "high", blast: "One service account and every integration that authenticates with it.", rollback: "Re-enable the account in the identity provider. Dependent jobs resume on their next run.", reason: "Administrator rights granted without a change record, followed by secret enumeration.", forceApprovals: 2 }); s.setIncident({ status: "awaiting_approval" }); } },
      { at: 54, agent: "guardian", branch: "approved", text: "Both approvers agreed. Guardian runs the action (simulated).", run: (s) => s.setIncident({ status: "contained" }) },
      { at: 64, agent: "recovery", branch: "approved", text: "Recovery confirms the account can no longer act.", run: (s) => { s.run("recovery", "Verified: the account is disabled and no privileged calls followed.", 94, ["verify_action", "check_health"]); s.setIncident({ status: "resolved", confidence: 94 }); } },
      { at: 54, agent: "investigator", branch: "rejected", text: "Rejected. The account stays active and the incident returns to a person.", run: (s) => { s.run("investigator", "Containment was rejected. No action taken. A person must review the grant.", 55, ["build_timeline"]); s.setIncident({ status: "investigating" }); } },
      report,
    ],
  },
  {
    id: "vulnerability-exposure", title: "Vulnerability exposure", severity: "high", category: "Exposure",
    blurb: "A known-exploited vulnerability sits on an internet-facing service.",
    teaches: "Risk prioritization and verified remediation.",
    incidentTitle: (a) => `Exploited vulnerability exposed on ${a}`,
    summary: (_i, a, ip) => `A remote administration port on ${a} is open to the internet and a known-exploited flaw affects it. Probing seen from ${ip}.`,
    steps: [
      { at: 0, agent: "vulncore", text: "VulnCore finds a critical flaw known to be exploited in the wild.", run: (s) => { s.evidence("Vulnerability", `${s.asset.name} runs a service with a critical, actively exploited flaw (fictional reference).`, [], 88); s.run("vulncore", "Critical flaw, exploit code is public. Prioritized above every other open item.", 88, ["read_vulnerabilities", "score_risk"]); s.setIncident({ status: "new", confidence: 74 }); } },
      { at: 10, agent: "pathfinder", text: "Pathfinder checks exposure and finds the port reachable from the internet.", run: (s) => { const e = s.event("port_probe", "medium", "blocked", "unknown", s.attackerIp); s.evidence("Exposure", `${s.asset.name} accepts remote administration from any address. Probing seen from ${s.attackerIp}.`, [e], 84); s.run("pathfinder", "The port is open to the world. This turns a theoretical flaw into a practical one.", 90, ["check_exposure", "map_dependencies"]); s.setIncident({ status: "triaging" }); } },
      { at: 22, agent: "investigator", text: "Investigator looks for signs it has already been used.", run: (s) => { const ev = s.evidence("Compromise check", "No successful remote sessions and no new accounts. Only blocked probes. Not exploited yet.", [], 82); s.narrate("A critical, actively exploited flaw affects a service open to the internet.", []); s.narrate("Probes have started but were all blocked. There is no sign of compromise.", [ev]); s.hypothesis("Exposure only, not yet exploited", 82, [ev], [], "leading"); s.hypothesis("Already compromised", 18, [], [ev], "ruled_out"); s.run("investigator", "Time-sensitive but not an active breach.", 82, ["query_events", "correlate"]); s.setIncident({ status: "investigating", confidence: 82, uncertainty: "Cannot see traffic that bypassed logging. The patch window is the owner's decision." }); } },
      { at: 34, agent: "guardian", gate: "approval", text: "Guardian proposes closing the port. A person must approve.", run: (s) => { s.run("guardian", "Proposing to close remote administration from the internet until the patch lands.", 86, ["read_policy", "propose_action", "request_approval"], "execute_action"); s.proposeAction("close_port", s.attackerIp, { risk: "medium", blast: `Remote administration of ${s.asset.name} from outside the network.`, rollback: "Reopen the port from the incident page.", reason: "Removes the exposure while the fix is scheduled." }); s.setIncident({ status: "awaiting_approval" }); } },
      { at: 46, agent: "guardian", branch: "approved", text: "Approved. Guardian closes the port (simulated).", run: (s) => s.setIncident({ status: "contained" }) },
      { at: 56, agent: "recovery", branch: "approved", text: "Recovery re-scans and verifies the exposure is gone.", run: (s) => { s.run("recovery", "Verified: the port no longer answers from the internet. The flaw remains until patched.", 95, ["verify_action", "check_health"]); s.closeVuln(); s.setIncident({ status: "resolved", confidence: 95 }); } },
      { at: 46, agent: "investigator", branch: "rejected", text: "Rejected. The exposure stays open and the incident stays with a person.", run: (s) => { s.run("investigator", "Containment rejected. The port remains reachable. A person must decide on a patch window.", 60, ["build_timeline"]); s.setIncident({ status: "investigating" }); } },
      { ...report, at: 64 },
    ],
  },
  {
    id: "false-positive", title: "False positive", severity: "medium", category: "Anomaly",
    blurb: "A traffic spike that looks hostile but has an innocent cause.",
    teaches: "Honest uncertainty: AEGIS escalates instead of guessing.",
    incidentTitle: (a) => `Unusual request volume to ${a}`,
    summary: (_i, a, ip) => `Request volume to ${a} rose sharply from ${ip}. It may be an attack or a planned event.`,
    steps: [
      { at: 0, agent: "sentinel", text: "Sentinel sees request volume ten times higher than normal.", run: (s) => { const e = s.event("traffic_spike", "medium", "success", "web visitors", s.attackerIp); s.evidence("Traffic spike", `Requests to ${s.asset.name} jumped ten times in 15 minutes from a narrow set of addresses.`, [e], 52); s.setIncident({ status: "new", confidence: 52 }); } },
      { at: 10, agent: "oracle", text: "Oracle finds no match in threat intelligence.", run: (s) => s.run("oracle", "No reputation hits for the source addresses.", 40, ["lookup_indicator"]) },
      { at: 20, agent: "investigator", text: "Investigator cannot tell an attack from a busy day.", run: (s) => { const ev = s.evidence("Behavior pattern", "The requests look like normal browsing: valid pages, realistic timing, no errors. That fits a campaign as well as a scraper.", [], 48); s.narrate("Volume is ten times normal but the requests look like ordinary visits.", [ev]); s.hypothesis("A scraping or probing bot", 45, [ev], [], "plausible"); s.hypothesis("A marketing campaign drove real visitors", 55, [ev], [], "plausible"); s.run("investigator", "Confidence is low. AEGIS does not guess here, so it escalates to a person.", 48, ["query_events", "correlate"]); s.setIncident({ status: "investigating", confidence: 48, uncertain: true, uncertainty: "No campaign calendar is connected, so AEGIS cannot tell whether this was planned." }); } },
      { at: 32, agent: "command", gate: "close", text: "Confidence is under 56%. Command escalates to a person instead of acting.", run: (s) => { s.run("command", "Escalated to an analyst: low confidence, no action proposed. AEGIS will not block real customers on a guess.", 48, ["open_incident"]); s.setIncident({ status: "triaging", uncertain: true }); } },
      { at: 44, agent: "recovery", branch: "closed", text: "Closed as a false positive by a person. Recovery records the reason.", run: (s) => s.run("recovery", "Closed by an analyst as a false positive. The reason is in the audit log and will tune future detection.", 90, ["close_incident"]) },
      { ...report, at: 56 },
    ],
  },
];

export const scenarioById = (id: ScenarioId): ScenarioDef => SCENARIOS.find((s) => s.id === id)!;
