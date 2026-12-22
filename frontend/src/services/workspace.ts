import { AGENTS, AGENT_ORDER } from "@/config/agents";
import { PLANS } from "@/config/plans";
import { ServiceError, notFound, type TenantContext } from "@/domain/context";
import { evaluatePolicy, type PolicyDecision } from "@/domain/policy";
import type {
  ActionKind, AgentKey, ApiKey, AuditEntry, Criticality, IntegrationKind, Notification, PolicyMode, Role, SecurityEvent, Severity, User, Vulnerability,
} from "@/domain/schemas";
import { can } from "@/domain/permissions";
import { eventsProcessed, funnel, incidentTrend, incidentsBySeverity, meanTimeToTriageMins, openIncidents, pendingApprovals, postureScore, topRiskyAssets, SEVERITY_RANK } from "@/lib/selectors";
import { getDb, guardRead, guardWrite, latency, newId, nowIso, paginate, touch, userName, writeAudit, type Page } from "./base";
import { incidentService } from "./incidents";

/* ----------------------------- Events ----------------------------- */
export interface EventFilters { q?: string; range?: "24h" | "7d" | "30d"; source?: string; type?: string; severity?: Severity; page?: number; pageSize?: number }
export interface EventSearchResult {
  page: Page<SecurityEvent>;
  facets: { source: Record<string, number>; type: Record<string, number>; severity: Record<string, number> };
  histogram: { label: string; count: number }[];
  indexed: number;
}
const RANGE_MS = { "24h": 86400000, "7d": 7 * 86400000, "30d": 30 * 86400000 };

export const eventService = {
  async search(ctx: TenantContext, f: EventFilters = {}): Promise<EventSearchResult> {
    await latency();
    guardRead(ctx, "incident.read");
    const db = getDb();
    const now = Date.parse(nowIso());
    const range = f.range ?? "30d";
    const all = db.events.filter((e) => e.tenantId === ctx.tenantId);
    const inRange = all.filter((e) => now - Date.parse(e.ts) <= RANGE_MS[range]);
    const q = f.q?.trim().toLowerCase();
    const matched = inRange.filter((e) => (!q || `${e.id} ${e.type} ${e.actor} ${e.ip} ${e.source}`.toLowerCase().includes(q)) && (!f.source || e.source === f.source) && (!f.type || e.type === f.type) && (!f.severity || e.severity === f.severity));
    const facet = (k: "source" | "type" | "severity") => matched.reduce<Record<string, number>>((m, e) => ((m[e[k]] = (m[e[k]] ?? 0) + 1), m), {});
    const buckets = 24;
    const span = RANGE_MS[range] / buckets;
    const hist = Array.from({ length: buckets }, (_, i) => ({ label: new Date(now - (buckets - i) * span).toISOString().slice(range === "24h" ? 11 : 5, range === "24h" ? 16 : 10), count: 0 }));
    for (const e of matched) {
      const idx = buckets - 1 - Math.floor((now - Date.parse(e.ts)) / span);
      if (idx >= 0 && idx < buckets) hist[idx].count += 1;
    }
    return { page: paginate(matched, f.page ?? 0, f.pageSize ?? 15), facets: { source: facet("source"), type: facet("type"), severity: facet("severity") }, histogram: hist, indexed: all.length };
  },
  async get(ctx: TenantContext, id: string): Promise<SecurityEvent> {
    await latency();
    guardRead(ctx, "incident.read");
    const e = getDb().events.find((x) => x.id === id && x.tenantId === ctx.tenantId);
    if (!e) throw notFound();
    return e;
  },
};

/* ----------------------------- Assets ----------------------------- */
export const assetService = {
  async list(ctx: TenantContext, f: { q?: string; criticality?: Criticality; page?: number; pageSize?: number } = {}) {
    await latency();
    guardRead(ctx, "incident.read");
    const db = getDb();
    const q = f.q?.trim().toLowerCase();
    const rows = db.assets
      .filter((a) => a.tenantId === ctx.tenantId && (!f.criticality || a.criticality === f.criticality) && (!q || `${a.name} ${a.type} ${a.ip}`.toLowerCase().includes(q)))
      .map((a) => ({ ...a, ownerName: a.ownerId ? userName(a.ownerId) : "Unassigned", openIncidents: openIncidents(db, ctx.tenantId).filter((i) => i.assetIds.includes(a.id)).length, openVulns: db.vulnerabilities.filter((v) => v.assetId === a.id && (v.status === "open" || v.status === "in_progress")).length }))
      .sort((a, b) => b.riskScore - a.riskScore);
    return paginate(rows, f.page ?? 0, f.pageSize ?? 15);
  },
  async graph(ctx: TenantContext) {
    await latency();
    guardRead(ctx, "incident.read");
    const assets = getDb().assets.filter((a) => a.tenantId === ctx.tenantId);
    return { assets, edges: assets.flatMap((a) => a.dependsOn.filter((d) => assets.some((x) => x.id === d)).map((d) => ({ from: a.id, to: d }))) };
  },
  async get(ctx: TenantContext, id: string) {
    await latency();
    guardRead(ctx, "incident.read");
    const db = getDb();
    const asset = db.assets.find((a) => a.id === id && a.tenantId === ctx.tenantId);
    if (!asset) throw notFound();
    return {
      asset, ownerName: asset.ownerId ? userName(asset.ownerId) : "Unassigned",
      dependsOn: db.assets.filter((a) => asset.dependsOn.includes(a.id) && a.tenantId === ctx.tenantId),
      dependents: db.assets.filter((a) => a.dependsOn.includes(id) && a.tenantId === ctx.tenantId),
      incidents: db.incidents.filter((i) => i.assetIds.includes(id) && i.tenantId === ctx.tenantId),
      vulnerabilities: db.vulnerabilities.filter((v) => v.assetId === id && v.tenantId === ctx.tenantId),
      events: db.events.filter((e) => e.assetId === id && e.tenantId === ctx.tenantId).slice(0, 12),
    };
  },
};

/* -------------------------- Vulnerabilities -------------------------- */
export interface VulnFilters { q?: string; severity?: Severity; status?: Vulnerability["status"]; sort?: "riskScore" | "detectedAt" | "severity"; dir?: "asc" | "desc"; page?: number; pageSize?: number }
export const vulnerabilityService = {
  async list(ctx: TenantContext, f: VulnFilters = {}) {
    await latency();
    guardRead(ctx, "incident.read");
    const db = getDb();
    const q = f.q?.trim().toLowerCase();
    const dir = f.dir === "asc" ? 1 : -1;
    const rows = db.vulnerabilities
      .filter((v) => v.tenantId === ctx.tenantId && (!f.severity || v.severity === f.severity) && (!f.status || v.status === f.status) && (!q || `${v.ref} ${v.title}`.toLowerCase().includes(q)))
      .map((v) => ({ ...v, assetName: db.assets.find((a) => a.id === v.assetId)?.name ?? v.assetId }))
      .sort((a, b) => (f.sort === "detectedAt" ? a.detectedAt.localeCompare(b.detectedAt) : f.sort === "severity" ? SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] : a.riskScore - b.riskScore) * dir);
    const all = db.vulnerabilities.filter((v) => v.tenantId === ctx.tenantId);
    return { page: paginate(rows, f.page ?? 0, f.pageSize ?? 12), summary: { total: all.length, open: all.filter((v) => v.status === "open" || v.status === "in_progress").length, critical: all.filter((v) => v.severity === "critical" && v.status !== "verified").length, verified: all.filter((v) => v.status === "verified").length } };
  },
  async get(ctx: TenantContext, id: string) {
    await latency();
    guardRead(ctx, "incident.read");
    const db = getDb();
    const v = db.vulnerabilities.find((x) => x.id === id && x.tenantId === ctx.tenantId);
    if (!v) throw notFound();
    return { vuln: v, asset: db.assets.find((a) => a.id === v.assetId)!, relatedIncidents: db.incidents.filter((i) => i.assetIds.includes(v.assetId) && i.tenantId === ctx.tenantId).slice(0, 4) };
  },
  async setStatus(ctx: TenantContext, id: string, status: Vulnerability["status"]) {
    await latency();
    guardWrite(ctx, "incident.update");
    const v = getDb().vulnerabilities.find((x) => x.id === id && x.tenantId === ctx.tenantId);
    if (!v) throw notFound();
    v.status = status;
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Changed vulnerability status", target: v.ref, outcome: "success", approvalId: null, detail: status });
    touch();
  },
};

/* ------------------------------ Agents ------------------------------ */
export const agentService = {
  async list(ctx: TenantContext) {
    await latency();
    guardRead(ctx, "incident.read");
    const db = getDb();
    return AGENT_ORDER.map((k) => db.agents.find((a) => a.tenantId === ctx.tenantId && a.key === k)!).filter(Boolean).map((a) => ({ ...a, name: AGENTS[a.key].name, role: AGENTS[a.key].role, description: AGENTS[a.key].description, runs: db.agentRuns.filter((r) => r.tenantId === ctx.tenantId && r.agent === a.key).length }));
  },
  async get(ctx: TenantContext, key: string) {
    await latency();
    guardRead(ctx, "incident.read");
    const db = getDb();
    const agent = db.agents.find((a) => a.tenantId === ctx.tenantId && a.key === key);
    if (!agent) throw notFound();
    const runs = db.agentRuns.filter((r) => r.tenantId === ctx.tenantId && r.agent === key).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    return {
      agent: { ...agent, name: AGENTS[agent.key as AgentKey].name, role: AGENTS[agent.key as AgentKey].role, description: AGENTS[agent.key as AgentKey].description }, runs: runs.slice(0, 25),
      toolCalls: db.toolCalls.filter((t) => runs.some((r) => r.id === t.runId)).slice(0, 30), runCount: runs.length, successRate: runs.length ? runs.filter((r) => r.outcome === "success").length / runs.length : 0,
    };
  },
  async graph(ctx: TenantContext) {
    await latency();
    guardRead(ctx, "incident.read");
    const db = getDb();
    return { agents: AGENT_ORDER.map((k) => db.agents.find((a) => a.tenantId === ctx.tenantId && a.key === k)!), open: openIncidents(db, ctx.tenantId).length };
  },
};

/* --------------------------- Integrations --------------------------- */
export const integrationService = {
  async list(ctx: TenantContext) {
    await latency();
    guardRead(ctx, "integration.read");
    return getDb().integrations.filter((i) => i.tenantId === ctx.tenantId);
  },
  async get(ctx: TenantContext, id: string) {
    await latency();
    guardRead(ctx, "integration.read");
    const i = getDb().integrations.find((x) => x.id === id && x.tenantId === ctx.tenantId);
    if (!i) throw notFound();
    return i;
  },
  async connect(ctx: TenantContext, input: { kind: IntegrationKind; name: string; dataTypes: string[]; permissions: string[] }) {
    await latency();
    guardWrite(ctx, "integration.manage");
    const db = getDb();
    if (!input.dataTypes.length) throw new ServiceError("invalid", "Choose at least one data type.");
    const integ = { id: newId("int"), tenantId: ctx.tenantId, kind: input.kind, name: input.name, status: "connected" as const, lastEventAt: nowIso(), volume: Array.from({ length: 14 }, () => 0), dataTypes: input.dataTypes, permissions: input.permissions, actionPerms: {}, errors: [] };
    db.integrations.push(integ);
    const t = db.tenants.find((x) => x.id === ctx.tenantId)!;
    t.onboardingDone.source = true;
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Connected integration", target: input.name, outcome: "success", approvalId: null, detail: "Read-only access. Simulated connection test passed." });
    touch();
    return integ;
  },
  async setActionPerm(ctx: TenantContext, id: string, action: string, enabled: boolean) {
    await latency();
    guardWrite(ctx, "integration.manage");
    const i = getDb().integrations.find((x) => x.id === id && x.tenantId === ctx.tenantId);
    if (!i) throw notFound();
    i.actionPerms[action] = enabled;
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: enabled ? "Enabled action permission" : "Disabled action permission", target: `${i.name}: ${action}`, outcome: "success", approvalId: null, detail: "Action permissions are separate from read access and off by default." });
    touch();
  },
  async disconnect(ctx: TenantContext, id: string) {
    await latency();
    guardWrite(ctx, "integration.manage");
    const i = getDb().integrations.find((x) => x.id === id && x.tenantId === ctx.tenantId);
    if (!i) throw notFound();
    i.status = "disconnected";
    for (const k of Object.keys(i.actionPerms)) i.actionPerms[k] = false;
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Disconnected integration", target: i.name, outcome: "success", approvalId: null, detail: "Credentials revoked. Action permissions switched off." });
    touch();
  },
};

/* ------------------------------ Policy ------------------------------ */
export const policyService = {
  async get(ctx: TenantContext) {
    await latency();
    guardRead(ctx, "policy.read");
    const db = getDb();
    return { policy: db.policies.find((p) => p.tenantId === ctx.tenantId)!, killSwitch: db.tenants.find((t) => t.id === ctx.tenantId)!.killSwitch };
  },
  async setRule(ctx: TenantContext, action: ActionKind, criticality: Criticality, mode: PolicyMode) {
    await latency();
    guardWrite(ctx, "policy.edit");
    const p = getDb().policies.find((x) => x.tenantId === ctx.tenantId)!;
    const rule = p.rules.find((r) => r.action === action && r.criticality === criticality)!;
    const prev = rule.mode;
    rule.mode = mode;
    p.history.unshift({ at: nowIso(), by: ctx.userId, change: `${action.replace(/_/g, " ")} on ${criticality}: ${prev} to ${mode}` });
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Changed policy", target: `${action} / ${criticality}`, outcome: "success", approvalId: null, detail: `${prev} to ${mode}` });
    touch();
  },
  async simulate(ctx: TenantContext, action: ActionKind, criticality: Criticality): Promise<PolicyDecision> {
    await latency();
    guardRead(ctx, "policy.read");
    const db = getDb();
    return evaluatePolicy(db.policies.find((p) => p.tenantId === ctx.tenantId)!, action, criticality, db.tenants.find((t) => t.id === ctx.tenantId)!.killSwitch);
  },
  async setKillSwitch(ctx: TenantContext, on: boolean) {
    await latency();
    guardWrite(ctx, "killswitch.toggle");
    getDb().tenants.find((t) => t.id === ctx.tenantId)!.killSwitch = on;
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: on ? "Activated kill switch" : "Deactivated kill switch", target: "All agent actions", outcome: "success", approvalId: null, detail: on ? "All agent actions are stopped." : "Agent actions resumed under policy." });
    touch();
  },
};

/* ------------------------------ Reports ------------------------------ */
export interface ReportView { id: string; title: string; kind: string; createdAt: string; sections: { heading: string; rows: [string, string][] }[] }

export const reportService = {
  async list(ctx: TenantContext) {
    await latency();
    guardRead(ctx, "report.read");
    return getDb().reports.filter((r) => r.tenantId === ctx.tenantId);
  },
  async get(ctx: TenantContext, id: string): Promise<ReportView> {
    await latency();
    guardRead(ctx, "report.read");
    const db = getDb();
    const r = db.reports.find((x) => x.id === id && x.tenantId === ctx.tenantId);
    if (!r) throw notFound();
    const sev = incidentsBySeverity(db, ctx.tenantId);
    const inc = db.incidents.filter((i) => i.tenantId === ctx.tenantId);
    const sections: ReportView["sections"] = [];
    if (r.kind === "executive") {
      const p = postureScore(db, ctx.tenantId);
      sections.push({ heading: "Posture", rows: [["Posture score", `${p.score} / 100`], ["Open incidents", String(openIncidents(db, ctx.tenantId).length)], ["Critical open", String(sev.critical)], ["High open", String(sev.high)]] });
      sections.push({ heading: "Operations", rows: [["Mean time to triage", `${meanTimeToTriageMins(db, ctx.tenantId)} min`], ["Events processed (30d)", eventsProcessed(db, ctx.tenantId, 30).toLocaleString("en-US")], ["Pending approvals", String(pendingApprovals(db, ctx.tenantId).length)], ["False positives closed", String(inc.filter((i) => i.status === "false_positive").length)]] });
    } else if (r.kind === "compliance") {
      const approvals = db.approvals.filter((a) => a.tenantId === ctx.tenantId);
      sections.push({ heading: "Access control evidence", rows: [["Approvals recorded", String(approvals.length)], ["Actions needing two approvers", String(db.actions.filter((a) => a.tenantId === ctx.tenantId && a.requiredApprovals === 2).length)], ["Audit entries (immutable)", String(db.audit.filter((a) => a.tenantId === ctx.tenantId).length)], ["Users with MFA", `${db.users.filter((u) => u.tenantId === ctx.tenantId && u.mfa).length} of ${db.users.filter((u) => u.tenantId === ctx.tenantId).length}`]] });
      sections.push({ heading: "Monitoring coverage", rows: [["Integrations connected", String(db.integrations.filter((i) => i.tenantId === ctx.tenantId && i.status === "connected").length)], ["Assets monitored", String(db.assets.filter((a) => a.tenantId === ctx.tenantId).length)], ["Retention (days)", String(db.tenants.find((t) => t.id === ctx.tenantId)!.retentionDays)]] });
    } else {
      const i = inc.find((x) => x.id === r.incidentId);
      sections.push({ heading: "Incident", rows: i ? [["ID", i.id], ["Title", i.title], ["Severity", i.severity], ["Status", i.status], ["Confidence", `${i.confidence}%`], ["Summary", i.summary]] : [["Incident", "Not available"]] });
    }
    return { id: r.id, title: r.title, kind: r.kind, createdAt: r.createdAt, sections };
  },
  async exportCsv(ctx: TenantContext, id: string): Promise<string> {
    const v = await reportService.get(ctx, id);
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    return ["section,field,value", ...v.sections.flatMap((s) => s.rows.map(([k, val]) => [s.heading, k, val].map(esc).join(",")))].join("\n");
  },
};

/* ------------------------------- Audit ------------------------------- */
export interface AuditFilters { q?: string; actorType?: AuditEntry["actorType"]; outcome?: AuditEntry["outcome"]; page?: number; pageSize?: number }
export const auditService = {
  async list(ctx: TenantContext, f: AuditFilters = {}) {
    await latency();
    guardRead(ctx, "audit.read");
    const q = f.q?.trim().toLowerCase();
    const rows = getDb().audit.filter((a) => a.tenantId === ctx.tenantId && (!f.actorType || a.actorType === f.actorType) && (!f.outcome || a.outcome === f.outcome) && (!q || `${a.actor} ${a.action} ${a.target} ${a.detail}`.toLowerCase().includes(q)));
    return paginate(rows, f.page ?? 0, f.pageSize ?? 15);
  },
  async exportCsv(ctx: TenantContext, f: AuditFilters = {}): Promise<string> {
    const all = await auditService.list(ctx, { ...f, page: 0, pageSize: 100000 });
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    return ["timestamp,actor_type,actor,action,target,outcome,approval", ...all.rows.map((a) => [a.ts, a.actorType, a.actor, a.action, a.target, a.outcome, a.approvalId ?? ""].map(esc).join(","))].join("\n");
  },
  async get(ctx: TenantContext, id: string) {
    await latency();
    guardRead(ctx, "audit.read");
    const e = getDb().audit.find((a) => a.id === id && a.tenantId === ctx.tenantId);
    if (!e) throw notFound();
    return e;
  },
};

/* ------------------------------- Team ------------------------------- */
const CLIENT_ASSIGNABLE: Role[] = ["client_admin", "analyst", "approver", "auditor"];
export const teamService = {
  async list(ctx: TenantContext) {
    await latency();
    guardRead(ctx, "team.read");
    return getDb().users.filter((u) => u.tenantId === ctx.tenantId);
  },
  async invite(ctx: TenantContext, input: { name: string; email: string; role: Role }): Promise<User> {
    await latency();
    guardWrite(ctx, "team.manage");
    const db = getDb();
    if (!CLIENT_ASSIGNABLE.includes(input.role)) throw new ServiceError("invalid", "Invalid role.");
    if (db.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) throw new ServiceError("conflict", "That email is already in use.");
    const u: User = { id: newId("usr"), tenantId: ctx.tenantId, name: input.name, email: input.email, role: input.role, mfa: false, active: true, lastLoginAt: null, title: "Invited" };
    db.users.push(u);
    db.tenants.find((t) => t.id === ctx.tenantId)!.onboardingDone.team = true;
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Invited user", target: input.email, outcome: "success", approvalId: null, detail: `Role: ${input.role}` });
    touch();
    return u;
  },
  async setRole(ctx: TenantContext, userId: string, role: Role) {
    await latency();
    guardWrite(ctx, "team.manage");
    const u = getDb().users.find((x) => x.id === userId && x.tenantId === ctx.tenantId);
    if (!u) throw notFound();
    if (u.id === ctx.userId) throw new ServiceError("forbidden", "You cannot change your own role.");
    u.role = role;
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Changed role", target: u.email, outcome: "success", approvalId: null, detail: role });
    touch();
  },
  async setActive(ctx: TenantContext, userId: string, active: boolean) {
    await latency();
    guardWrite(ctx, "team.manage");
    const u = getDb().users.find((x) => x.id === userId && x.tenantId === ctx.tenantId);
    if (!u) throw notFound();
    if (u.id === ctx.userId) throw new ServiceError("forbidden", "You cannot deactivate yourself.");
    u.active = active;
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: active ? "Reactivated user" : "Deactivated user", target: u.email, outcome: "success", approvalId: null, detail: "" });
    touch();
  },
};

/* ------------------------------ Settings ------------------------------ */
export const settingsService = {
  async get(ctx: TenantContext) {
    await latency();
    guardRead(ctx, "settings.read");
    const db = getDb();
    const tenant = db.tenants.find((t) => t.id === ctx.tenantId)!;
    const usage = db.usage.filter((u) => u.tenantId === ctx.tenantId);
    const plan = PLANS.find((p) => p.id === tenant.plan)!;
    return { tenant, plan, apiKeys: db.apiKeys.filter((k) => k.tenantId === ctx.tenantId), usage: { events: usage.reduce((a, u) => a + u.events, 0), storageGb: Math.round(usage.reduce((a, u) => a + u.storageGb, 0)), users: db.users.filter((u) => u.tenantId === ctx.tenantId && u.active).length, integrations: db.integrations.filter((i) => i.tenantId === ctx.tenantId && i.status !== "disconnected").length } };
  },
  async update(ctx: TenantContext, patch: { name?: string; retentionDays?: number; residency?: string; ssoEnabled?: boolean; notificationPrefs?: Record<string, boolean> }) {
    await latency();
    guardWrite(ctx, "settings.edit");
    const t = getDb().tenants.find((x) => x.id === ctx.tenantId)!;
    if (patch.name !== undefined && !patch.name.trim()) throw new ServiceError("invalid", "Organization name is required.");
    Object.assign(t, patch, patch.notificationPrefs ? { notificationPrefs: { ...t.notificationPrefs, ...patch.notificationPrefs } } : {});
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Changed settings", target: "Organization", outcome: "success", approvalId: null, detail: Object.keys(patch).join(", ") });
    touch();
  },
  /** Returns the full key once. Afterwards only the masked prefix is ever available. */
  async createApiKey(ctx: TenantContext, name: string): Promise<{ key: ApiKey; secret: string }> {
    await latency();
    guardWrite(ctx, "settings.edit");
    if (!name.trim()) throw new ServiceError("invalid", "Name is required.");
    const db = getDb();
    const n = db.apiKeys.length + 1;
    const key: ApiKey = { id: newId("key"), tenantId: ctx.tenantId, name: name.trim(), prefix: `ak_live_new${n}x`, createdAt: nowIso(), lastUsedAt: null, scope: "ingest:write", revoked: false };
    db.apiKeys.push(key);
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Created API key", target: key.name, outcome: "success", approvalId: null, detail: "Shown once." });
    touch();
    return { key, secret: `${key.prefix}_DEMO_ILLUSTRATIVE_ONLY_${String(n).padStart(4, "0")}` };
  },
  async revokeApiKey(ctx: TenantContext, id: string) {
    await latency();
    guardWrite(ctx, "settings.edit");
    const k = getDb().apiKeys.find((x) => x.id === id && x.tenantId === ctx.tenantId);
    if (!k) throw notFound();
    k.revoked = true;
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Revoked API key", target: k.name, outcome: "success", approvalId: null, detail: "" });
    touch();
  },
  async addWebhook(ctx: TenantContext, url: string, events: string[]) {
    await latency();
    guardWrite(ctx, "settings.edit");
    if (!/^https:\/\/.+\.example(\/.*)?$/.test(url)) throw new ServiceError("invalid", "Use an https URL on a .example domain in the demo.");
    getDb().tenants.find((t) => t.id === ctx.tenantId)!.webhooks.push({ id: newId("wh"), url, events, active: true });
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Added webhook", target: url, outcome: "success", approvalId: null, detail: events.join(", ") });
    touch();
  },
  async removeWebhook(ctx: TenantContext, id: string) {
    await latency();
    guardWrite(ctx, "settings.edit");
    const t = getDb().tenants.find((x) => x.id === ctx.tenantId)!;
    t.webhooks = t.webhooks.filter((w) => w.id !== id);
    touch();
  },
  async completeOnboarding(ctx: TenantContext, step: string) {
    await latency();
    guardWrite(ctx, "settings.edit");
    getDb().tenants.find((t) => t.id === ctx.tenantId)!.onboardingDone[step] = true;
    touch();
  },
};

/* ------------------------------ Overview ------------------------------ */
export const overviewService = {
  async get(ctx: TenantContext) {
    await latency();
    guardRead(ctx, "incident.read");
    const db = getDb();
    const t = ctx.tenantId;
    const now = nowIso();
    const recent = db.events.filter((e) => e.tenantId === t && Date.parse(e.ts) <= Date.parse(now)).slice(0, 12);
    return {
      posture: postureScore(db, t), bySeverity: incidentsBySeverity(db, t), open: openIncidents(db, t).length, pending: pendingApprovals(db, t).length, mttt: meanTimeToTriageMins(db, t),
      events30: eventsProcessed(db, t, 30), events1: eventsProcessed(db, t, 1), funnel: funnel(db, t), trend: incidentTrend(db, t, now, 30), recent,
      agents: AGENT_ORDER.map((k) => db.agents.find((a) => a.tenantId === t && a.key === k)!).filter(Boolean), integrations: db.integrations.filter((i) => i.tenantId === t), topAssets: topRiskyAssets(db, t),
      killSwitch: db.tenants.find((x) => x.id === t)!.killSwitch, onboardingDone: db.tenants.find((x) => x.id === t)!.onboardingDone, hasData: db.assets.some((a) => a.tenantId === t),
    };
  },
};

/* --------------------------- Threat intelligence --------------------------- */
export const intelService = {
  async list(ctx: TenantContext) {
    await latency();
    guardRead(ctx, "incident.read");
    const db = getDb();
    return db.indicators.filter((i) => i.tenantId === ctx.tenantId).sort((a, b) => b.matches.length - a.matches.length || b.quality - a.quality);
  },
};

/* ----------------------------- Notifications ----------------------------- */
export const notificationService = {
  async list(ctx: TenantContext): Promise<Notification[]> {
    await latency();
    guardRead(ctx, "incident.read");
    return getDb().notifications.filter((n) => n.tenantId === ctx.tenantId && (n.userId === null || n.userId === ctx.userId)).sort((a, b) => b.ts.localeCompare(a.ts));
  },
  async markRead(ctx: TenantContext, id?: string) {
    await latency();
    guardRead(ctx, "incident.read");
    for (const n of getDb().notifications) if (n.tenantId === ctx.tenantId && (!id || n.id === id) && (n.userId === null || n.userId === ctx.userId)) n.read = true;
    touch();
  },
};

/* -------------------------------- Ask AEGIS -------------------------------- */
export const ASK_QUESTIONS = [
  { id: "critical", text: "What are the most critical open incidents?" },
  { id: "assets", text: "Which assets are at highest risk?" },
  { id: "approvals", text: "What approvals are waiting?" },
  { id: "week", text: "Summarize the last 7 days." },
  { id: "integrations", text: "Which integrations need attention?" },
  { id: "latest", text: "What did the agents do on the newest incident?" },
] as const;

export interface AskAnswer { text: string; citations: { label: string; href: string }[] }

export const askService = {
  async answer(ctx: TenantContext, questionId: string, slug: string): Promise<AskAnswer> {
    await latency();
    guardRead(ctx, "ask.use");
    const db = getDb();
    const t = ctx.tenantId;
    const inc = (i: { id: string }) => ({ label: i.id, href: `/t/${slug}/incidents/${i.id}` });
    switch (questionId) {
      case "critical": {
        const top = openIncidents(db, t).sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] || b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
        return { text: top.length ? `The most severe open incidents are: ${top.map((i) => `${i.id} (${i.severity}): ${i.title}`).join("; ")}.` : "There are no open incidents.", citations: top.map(inc) };
      }
      case "assets": {
        const top = topRiskyAssets(db, t, 3);
        return { text: top.length ? `Highest-risk assets: ${top.map((x) => `${x.asset.name} (risk ${x.asset.riskScore}, ${x.openIncidents} open incidents, ${x.openVulns} open vulnerabilities)`).join("; ")}.` : "No assets are monitored yet.", citations: top.map((x) => ({ label: x.asset.name, href: `/t/${slug}/assets/${x.asset.id}` })) };
      }
      case "approvals": {
        const p = pendingApprovals(db, t);
        return { text: p.length ? `${p.length} action${p.length > 1 ? "s are" : " is"} waiting: ${p.map((a) => `${a.kind.replace(/_/g, " ")} on ${a.target} (${a.requiredApprovals} approver${a.requiredApprovals > 1 ? "s" : ""})`).join("; ")}.` : "No approvals are waiting.", citations: p.length ? [{ label: "Approvals queue", href: `/t/${slug}/approvals` }] : [] };
      }
      case "week": {
        const cutoff = Date.parse(nowIso()) - 7 * 86400000;
        const week = db.incidents.filter((i) => i.tenantId === t && Date.parse(i.createdAt) >= cutoff);
        return { text: `In the last 7 days ${week.length} incidents were opened, ${week.filter((i) => i.status === "resolved").length} resolved and ${week.filter((i) => i.status === "false_positive").length} closed as false positives. Mean time to triage is ${meanTimeToTriageMins(db, t)} minutes.`, citations: [{ label: "All incidents", href: `/t/${slug}/incidents` }] };
      }
      case "integrations": {
        const bad = db.integrations.filter((i) => i.tenantId === t && i.status !== "connected");
        return { text: bad.length ? `${bad.map((i) => `${i.name} is ${i.status}${i.errors[0] ? ` (${i.errors[0].message})` : ""}`).join("; ")}.` : "All integrations are healthy.", citations: bad.map((i) => ({ label: i.name, href: `/t/${slug}/integrations/${i.id}` })) };
      }
      case "latest": {
        const latest = db.incidents.filter((i) => i.tenantId === t)[0];
        if (!latest) return { text: "There are no incidents yet.", citations: [] };
        const runs = db.agentRuns.filter((r) => r.incidentId === latest.id && r.tenantId === t);
        return { text: `On ${latest.id}, ${runs.map((r) => `${AGENTS[r.agent].name}: ${r.summary}`).join(" ")}`, citations: [inc(latest)] };
      }
      default:
        throw new ServiceError("invalid", "The demo supports only the suggested questions.");
    }
  },
};

export { can, incidentService };
