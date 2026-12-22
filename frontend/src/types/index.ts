export type Severity = "critical" | "high" | "medium" | "low" | "info";

export type AgentId =
  | "command"
  | "sentinel"
  | "pathfinder"
  | "vulncore"
  | "investigator"
  | "guardian"
  | "recovery"
  | "oracle";

export type AgentStatus =
  | "operational"
  | "analyzing"
  | "investigating"
  | "responding"
  | "idle"
  | "degraded";

export interface AgentHistoryEntry {
  time: string;
  task: string;
}

export interface AgentComm {
  time: string;
  with: AgentId;
  direction: "sent" | "received";
  message: string;
}

export interface Agent {
  id: AgentId;
  name: string;
  role: string;
  responsibility: string;
  description: string;
  status: AgentStatus;
  currentTask: string;
  /** 0-100, null when the concept of confidence does not apply. */
  confidence: number | null;
  lastActivity: string;
  processedEvents: number;
  /** 0-100 */
  workload: number;
  permissions: string[];
  history: AgentHistoryEntry[];
  comms: AgentComm[];
}

export type ThreatCategory =
  | "Unauthorized Access"
  | "Credential Abuse"
  | "Malware Indicators"
  | "Network Anomaly"
  | "Privilege Escalation"
  | "Suspicious API Activity"
  | "Configuration Exposure";

export type EventStatus =
  | "new"
  | "triaged"
  | "investigating"
  | "contained"
  | "resolved";

export interface SecurityEvent {
  id: string;
  timestamp: string;
  category: ThreatCategory;
  assetId: string;
  severity: Severity;
  source: AgentId;
  status: EventStatus;
  summary: string;
  incidentId?: string;
}

export type IncidentStatus =
  | "detected"
  | "investigating"
  | "containment-pending"
  | "contained"
  | "resolved";

export type ApprovalState = "not-required" | "pending" | "approved" | "rejected";

export interface TimelineEntry {
  time: string;
  actor: AgentId | "user" | "system";
  text: string;
}

export interface EvidenceItem {
  label: string;
  detail: string;
  source: string;
}

export interface Incident {
  id: string;
  title: string;
  severity: Severity;
  assetId: string;
  detectedAt: string;
  assignedAgent: AgentId;
  status: IncidentStatus;
  summary: string;
  affectedAssets: string[];
  involvedAgents: AgentId[];
  timeline: TimelineEntry[];
  evidence: EvidenceItem[];
  findings: string[];
  recommendedResponse: string;
  approval: ApprovalState;
  audit: TimelineEntry[];
  simulated?: boolean;
}

export type VulnStatus =
  | "open"
  | "in-progress"
  | "pending-verification"
  | "verified";

export interface Vulnerability {
  /** Fictional demo reference. These are NOT real CVE identifiers. */
  id: string;
  title: string;
  assetId: string;
  severity: Severity;
  riskScore: number;
  detectedAt: string;
  status: VulnStatus;
  description: string;
  components: string[];
  impact: string;
  remediation: string;
  verification: string;
}

export type AssetHealth = "healthy" | "degraded" | "critical";

export interface InfrastructureAsset {
  id: string;
  type: string;
  environment: string;
  health: AssetHealth;
  risk: Severity;
  lastActivity: string;
  /** 0-100 security posture score */
  posture: number;
  address: string;
  owner: string;
  description: string;
  dependsOn: string[];
  /** Position in the dependency map viewBox. */
  position: { x: number; y: number };
}

export type AuditCategory =
  | "agent-activity"
  | "user-action"
  | "security-event"
  | "config-change"
  | "approval"
  | "response";

export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  actorType: "agent" | "user" | "system";
  category: AuditCategory;
  action: string;
  target: string;
  outcome: "success" | "pending" | "denied" | "simulated";
  details: string;
}

export interface AppNotification {
  id: string;
  time: string;
  title: string;
  body: string;
  severity: Severity;
  read: boolean;
  link?: { kind: DetailKind; id: string };
}

export type DetailKind = "agent" | "incident" | "vulnerability" | "asset";

/* ---------- Simulation scenarios ---------- */

export interface ApprovalGate {
  title: string;
  action: string;
  risk: string;
  blastRadius: string;
  rollback: string;
}

export interface ScenarioStep {
  /** Ticks (seconds of simulated time) to wait before this step runs. */
  delay: number;
  actor: AgentId;
  log: string;
  agentStates?: Partial<Record<AgentId, { status: AgentStatus; task: string }>>;
  event?: {
    category: ThreatCategory;
    assetId: string;
    severity: Severity;
    source: AgentId;
    summary: string;
  };
  reasoning?: string;
  evidence?: EvidenceItem;
  gate?: ApprovalGate;
}

export interface ScenarioReport {
  headline: string;
  metrics: { label: string; value: string }[];
  actions: string[];
  recommendations: string[];
}

export interface SimulationScenario {
  id: "credential-abuse" | "vulnerability-exposure" | "privilege-escalation";
  code: "A" | "B" | "C";
  title: string;
  tagline: string;
  intro: string;
  agentsInvolved: AgentId[];
  incident: {
    title: string;
    severity: Severity;
    assetId: string;
    summary: string;
    recommendedResponse: string;
  };
  steps: ScenarioStep[];
  outcomeApproved: ScenarioReport;
  outcomeRejected: ScenarioReport;
}

export type ScenarioPhase = "idle" | "intro" | "running" | "awaiting" | "done";

export interface ScenarioLogEntry {
  id: string;
  time: string;
  actor: AgentId;
  text: string;
}
