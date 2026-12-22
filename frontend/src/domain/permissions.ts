import type { Role } from "./schemas";

/** Every capability the UI can check. One typed matrix, no scattered role checks. */
export const PERMISSIONS = [
  // client portal
  "incident.read", "incident.update", "incident.comment", "incident.assign", "incident.false_positive",
  "action.request", "action.approve",
  "integration.read", "integration.manage",
  "policy.read", "policy.edit", "killswitch.toggle",
  "team.read", "team.manage",
  "settings.read", "settings.edit",
  "audit.read", "report.read", "report.export",
  "simulation.run", "ask.use",
  // admin portal
  "admin.overview", "admin.clients.read", "admin.clients.create", "admin.clients.suspend", "admin.clients.plan",
  "admin.billing", "admin.support_access", "admin.platform.manage", "admin.agents",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const clientRead: Permission[] = ["incident.read", "integration.read", "policy.read", "team.read", "settings.read", "audit.read", "report.read", "ask.use"];

export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  super_admin: new Set<Permission>(["admin.overview", "admin.clients.read", "admin.clients.create", "admin.clients.suspend", "admin.clients.plan", "admin.billing", "admin.support_access", "admin.platform.manage", "admin.agents"]),
  platform_support: new Set<Permission>(["admin.overview", "admin.clients.read", "admin.support_access", "admin.agents"]),
  client_admin: new Set<Permission>([...clientRead, "incident.update", "incident.comment", "incident.assign", "incident.false_positive", "action.request", "action.approve", "integration.manage", "policy.edit", "killswitch.toggle", "team.manage", "settings.edit", "report.export", "simulation.run"]),
  analyst: new Set<Permission>([...clientRead, "incident.update", "incident.comment", "incident.assign", "incident.false_positive", "action.request", "report.export", "simulation.run"]),
  approver: new Set<Permission>([...clientRead, "action.approve", "incident.comment"]),
  auditor: new Set<Permission>(["incident.read", "audit.read", "report.read", "report.export", "policy.read", "integration.read", "team.read"]),
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: "Super Admin",
  platform_support: "Platform Support",
  client_admin: "Client Admin",
  analyst: "Security Analyst",
  approver: "Approver",
  auditor: "Auditor",
};

export const ROLE_SUMMARY: Record<Role, string> = {
  super_admin: "Manages every client and the platform. Sees metadata, not client security data.",
  platform_support: "Views client health and starts support sessions. No billing or suspension.",
  client_admin: "Manages users, integrations, policies, settings and approvals.",
  analyst: "Investigates incidents, comments, changes status and requests actions. Cannot approve.",
  approver: "Reviews incidents and approves or rejects proposed actions.",
  auditor: "Read-only access to the audit log and reports.",
};

export const isAdminRole = (role: Role) => role === "super_admin" || role === "platform_support";

export function landingPath(role: Role, tenantSlug: string | null): string {
  if (isAdminRole(role)) return "/admin";
  if (role === "approver") return `/t/${tenantSlug}/approvals`;
  if (role === "auditor") return `/t/${tenantSlug}/audit`;
  return `/t/${tenantSlug}`;
}
