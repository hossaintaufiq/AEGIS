import type { AgentKey } from "@/domain/schemas";

export interface AgentMeta {
  key: AgentKey;
  name: string;
  role: string;
  description: string;
  tools: string[];
  permissions: string[];
}

/** Agent names live only here. */
export const AGENTS: Record<AgentKey, AgentMeta> = {
  command: { key: "command", name: "Command", role: "Orchestrator", description: "Orchestrates agents, assigns tasks and enforces workflow policy.", tools: ["assign_task", "read_policy", "open_incident"], permissions: ["Read agent state", "Open and escalate incidents"] },
  sentinel: { key: "sentinel", name: "Sentinel", role: "Detection", description: "Monitors incoming events and detects suspicious behavior.", tools: ["query_events", "score_anomaly", "create_detection"], permissions: ["Read events", "Create detections"] },
  pathfinder: { key: "pathfinder", name: "Pathfinder", role: "Asset context", description: "Maintains asset and exposure context.", tools: ["read_inventory", "map_dependencies", "check_exposure"], permissions: ["Read assets", "Read integrations"] },
  vulncore: { key: "vulncore", name: "VulnCore", role: "Vulnerability analysis", description: "Assesses vulnerabilities and configuration weaknesses.", tools: ["read_vulnerabilities", "score_risk", "propose_fix"], permissions: ["Read assets", "Read vulnerabilities"] },
  investigator: { key: "investigator", name: "Investigator", role: "Investigation", description: "Correlates events and builds the incident timeline.", tools: ["query_events", "correlate", "build_timeline", "read_identity_logs"], permissions: ["Read events", "Write findings"] },
  guardian: { key: "guardian", name: "Guardian", role: "Response", description: "Proposes policy-compliant containment actions.", tools: ["read_policy", "propose_action", "request_approval"], permissions: ["Propose actions", "Request approvals"] },
  recovery: { key: "recovery", name: "Recovery", role: "Verification", description: "Verifies fixes and post-incident health.", tools: ["verify_action", "check_health", "close_incident"], permissions: ["Read assets", "Verify outcomes"] },
  oracle: { key: "oracle", name: "Oracle", role: "Threat intelligence", description: "Enriches findings with threat intelligence.", tools: ["lookup_indicator", "reputation_check", "map_technique"], permissions: ["Read indicator feeds"] },
};

export const AGENT_ORDER: AgentKey[] = ["command", "sentinel", "pathfinder", "vulncore", "investigator", "guardian", "recovery", "oracle"];
