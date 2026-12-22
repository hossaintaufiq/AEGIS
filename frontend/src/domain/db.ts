import type {
  Agent, AgentRun, ApiKey, Approval, Asset, Detection, Evidence, Hypothesis, Incident, Indicator, Integration, Invoice,
  Notification, Policy, Report, ResponseAction, SecurityEvent, SupportSession, Tenant, ToolCall, UsageRecord, User,
  Vulnerability, AuditEntry,
} from "./schemas";

/** The whole demo dataset. Every tenant-owned array carries tenantId on each record. */
export interface Db {
  tenants: Tenant[];
  users: User[];
  assets: Asset[];
  integrations: Integration[];
  events: SecurityEvent[];
  detections: Detection[];
  incidents: Incident[];
  evidence: Evidence[];
  hypotheses: Hypothesis[];
  agents: Agent[];
  agentRuns: AgentRun[];
  toolCalls: ToolCall[];
  actions: ResponseAction[];
  approvals: Approval[];
  policies: Policy[];
  vulnerabilities: Vulnerability[];
  indicators: Indicator[];
  reports: Report[];
  audit: AuditEntry[];
  platformAudit: AuditEntry[];
  notifications: Notification[];
  apiKeys: ApiKey[];
  invoices: Invoice[];
  usage: UsageRecord[];
  supportSessions: SupportSession[];
}

export const emptyDb = (): Db => ({
  tenants: [], users: [], assets: [], integrations: [], events: [], detections: [], incidents: [], evidence: [], hypotheses: [],
  agents: [], agentRuns: [], toolCalls: [], actions: [], approvals: [], policies: [], vulnerabilities: [], indicators: [],
  reports: [], audit: [], platformAudit: [], notifications: [], apiKeys: [], invoices: [], usage: [], supportSessions: [],
});
