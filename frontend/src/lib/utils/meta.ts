import type {
  AgentId,
  AgentStatus,
  AssetHealth,
  EventStatus,
  IncidentStatus,
  Severity,
  ThreatCategory,
  VulnStatus,
} from "@/types";

export const SEVERITIES: Severity[] = ["critical", "high", "medium", "low", "info"];

export const SEVERITY_META: Record<
  Severity,
  { label: string; text: string; chip: string; dot: string; hex: string; rank: number }
> = {
  critical: { label: "Critical", text: "text-crit", chip: "bg-crit/10 border-crit/30 text-crit", dot: "bg-crit", hex: "#FF5364", rank: 5 },
  high: { label: "High", text: "text-high", chip: "bg-high/10 border-high/30 text-high", dot: "bg-high", hex: "#FF8A4C", rank: 4 },
  medium: { label: "Medium", text: "text-warn", chip: "bg-warn/10 border-warn/30 text-warn", dot: "bg-warn", hex: "#F5B942", rank: 3 },
  low: { label: "Low", text: "text-accent", chip: "bg-accent/10 border-accent/30 text-accent", dot: "bg-accent", hex: "#39B8FF", rank: 2 },
  info: { label: "Informational", text: "text-muted", chip: "bg-muted/10 border-muted/30 text-muted", dot: "bg-muted", hex: "#91A2B8", rank: 1 },
};

export const AGENT_STATUS_META: Record<AgentStatus, { label: string; text: string; dot: string; hex: string }> = {
  operational: { label: "Operational", text: "text-ok", dot: "bg-ok", hex: "#21C98B" },
  analyzing: { label: "Analyzing", text: "text-accent", dot: "bg-accent", hex: "#39B8FF" },
  investigating: { label: "Investigating", text: "text-violet", dot: "bg-violet", hex: "#7C6CFF" },
  responding: { label: "Responding", text: "text-warn", dot: "bg-warn", hex: "#F5B942" },
  idle: { label: "Idle", text: "text-muted", dot: "bg-muted", hex: "#91A2B8" },
  degraded: { label: "Degraded", text: "text-crit", dot: "bg-crit", hex: "#FF5364" },
};

export const INCIDENT_STATUS_META: Record<IncidentStatus, { label: string; chip: string }> = {
  detected: { label: "Detected", chip: "bg-crit/10 border-crit/30 text-crit" },
  investigating: { label: "Investigating", chip: "bg-violet/10 border-violet/30 text-violet" },
  "containment-pending": { label: "Containment Pending", chip: "bg-warn/10 border-warn/30 text-warn" },
  contained: { label: "Contained", chip: "bg-accent/10 border-accent/30 text-accent" },
  resolved: { label: "Resolved", chip: "bg-ok/10 border-ok/30 text-ok" },
};

export const INCIDENT_STATUS_ORDER: IncidentStatus[] = [
  "detected",
  "investigating",
  "containment-pending",
  "contained",
  "resolved",
];

export const EVENT_STATUS_META: Record<EventStatus, { label: string; text: string }> = {
  new: { label: "New", text: "text-crit" },
  triaged: { label: "Triaged", text: "text-warn" },
  investigating: { label: "Investigating", text: "text-violet" },
  contained: { label: "Contained", text: "text-accent" },
  resolved: { label: "Resolved", text: "text-ok" },
};

export const VULN_STATUS_META: Record<VulnStatus, { label: string; chip: string }> = {
  open: { label: "Open", chip: "bg-crit/10 border-crit/30 text-crit" },
  "in-progress": { label: "In Progress", chip: "bg-warn/10 border-warn/30 text-warn" },
  "pending-verification": { label: "Pending Verification", chip: "bg-violet/10 border-violet/30 text-violet" },
  verified: { label: "Verified Fixed", chip: "bg-ok/10 border-ok/30 text-ok" },
};

export const HEALTH_META: Record<AssetHealth, { label: string; text: string; dot: string }> = {
  healthy: { label: "Healthy", text: "text-ok", dot: "bg-ok" },
  degraded: { label: "Degraded", text: "text-warn", dot: "bg-warn" },
  critical: { label: "Critical", text: "text-crit", dot: "bg-crit" },
};

export const CATEGORIES: ThreatCategory[] = [
  "Unauthorized Access",
  "Credential Abuse",
  "Malware Indicators",
  "Network Anomaly",
  "Privilege Escalation",
  "Suspicious API Activity",
  "Configuration Exposure",
];

export const CATEGORY_COLOR: Record<ThreatCategory, string> = {
  "Unauthorized Access": "#39B8FF",
  "Credential Abuse": "#7C6CFF",
  "Malware Indicators": "#FF5364",
  "Network Anomaly": "#21C98B",
  "Privilege Escalation": "#FF8A4C",
  "Suspicious API Activity": "#F5B942",
  "Configuration Exposure": "#91A2B8",
};

export const AGENT_ORDER: AgentId[] = [
  "command",
  "sentinel",
  "pathfinder",
  "vulncore",
  "investigator",
  "guardian",
  "recovery",
  "oracle",
];

export const AGENT_NAMES: Record<AgentId, string> = {
  command: "AEGIS Command",
  sentinel: "Sentinel",
  pathfinder: "Pathfinder",
  vulncore: "VulnCore",
  investigator: "Investigator",
  guardian: "Guardian",
  recovery: "Recovery",
  oracle: "Oracle",
};
