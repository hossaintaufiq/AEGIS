import type { AgentId } from "@/types";

export type ConnectionStatus = "connected" | "pending" | "not-started";

export interface IntegrationSource {
  id: string;
  name: string;
  category: "Cloud" | "Identity" | "Logs" | "Application" | "Security tools";
  access: string;
  provides: string[];
  consumers: AgentId[];
  status: ConnectionStatus;
  detail: string;
}

/** Fictional connection state for the demo client. Mirrors docs/CLIENT-INTEGRATION.md. */
export const INTEGRATION_SOURCES: IntegrationSource[] = [
  { id: "cloud", name: "Cloud audit and inventory", category: "Cloud", access: "Read-only role", provides: ["Audit logs (for example CloudTrail)", "Resource inventory and configuration metadata"], consumers: ["pathfinder", "sentinel", "vulncore"], status: "connected", detail: "Demo cloud account, read-only role verified." },
  { id: "identity", name: "Identity provider", category: "Identity", access: "Read-only API key", provides: ["Login and MFA events", "Admin and role changes"], consumers: ["sentinel", "investigator"], status: "connected", detail: "Demo identity tenant, system log read scope." },
  { id: "shipper", name: "Log shipper", category: "Logs", access: "Sends to AEGIS only", provides: ["Server log files", "Application log files"], consumers: ["sentinel", "investigator"], status: "connected", detail: "Fluent Bit on 4 demo hosts, redaction rules active." },
  { id: "sdk", name: "SDK / ingestion API", category: "Application", access: "Ingestion-only key", provides: ["Custom events: refunds, payouts, data exports"], consumers: ["sentinel", "investigator"], status: "pending", detail: "Key issued. Waiting for the client to ship the first event." },
  { id: "security-tools", name: "Security tool connections", category: "Security tools", access: "Read-only APIs and SIEM export", provides: ["Firewall and edge (WAF) alerts", "Endpoint detections", "SIEM export feed (regulated clients)"], consumers: ["sentinel", "oracle", "investigator"], status: "not-started", detail: "Scheduled after the read-only review period." },
];

export interface ActionPermission {
  id: string;
  name: string;
  description: string;
  rollback: string;
}

/** The only response actions that can ever be enabled. Everything else is out of scope. */
export const ACTION_PERMISSIONS: ActionPermission[] = [
  { id: "revoke-session", name: "Revoke a user session", description: "Ends an active session so the user must re-authenticate.", rollback: "User signs in again after step-up." },
  { id: "block-ip", name: "Block an IP address", description: "Adds a time-limited block for a single address at the edge.", rollback: "Block expires automatically or is removed on request." },
];

export interface PaperworkItem {
  id: string;
  title: string;
  detail: string;
  done: boolean;
}

export const PAPERWORK: PaperworkItem[] = [
  { id: "permission", title: "Written permission to monitor", detail: "Names the in-scope accounts, environments and tools.", done: true },
  { id: "dpa", title: "Data processing agreement", detail: "What data is processed, where it is stored, and each party's role.", done: true },
  { id: "retention", title: "Retention terms", detail: "How long each class of data may be kept, and deletion on termination.", done: false },
  { id: "assets", title: "Asset list", detail: "Critical systems and who owns what.", done: true },
  { id: "policy", title: "Approval policy", detail: "Which actions need approval and who may approve.", done: false },
];

export const TRUST_LADDER = [
  "Paperwork signed",
  "Asset list and approval policy",
  "Identity and cloud read-only",
  "Log shipper and SDK",
  "Security tools",
  "Read-only review period",
  "Limited actions enabled",
];
