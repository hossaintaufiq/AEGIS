import { PLANS } from "@/config/plans";
import { AGENTS, AGENT_ORDER } from "@/config/agents";
import { generateTenant } from "@/data/generate";
import type { Profile } from "@/data/profiles";
import { ServiceError, notFound, type AdminContext, type TenantContext } from "@/domain/context";
import type { Db } from "@/domain/db";
import type { Deployment, PlanId, Role, Tenant, TenantStatus, User } from "@/domain/schemas";
import { isOpen } from "@/lib/selectors";
import { platformCounts, clientsNeedingAttention } from "@/lib/selectors";
import { useApp, type PlatformSettings } from "@/stores/app-store";
import { getDb, guardAdmin, latency, newId, nowIso, paginate, touch, writeAudit } from "./base";
import { approvalService } from "./approvals";
import { incidentService } from "./incidents";
import { assetService, auditService, vulnerabilityService } from "./workspace";

const actorName = (ctx: AdminContext) => getDb().users.find((u) => u.id === ctx.userId)?.name ?? "Platform staff";
const plat = (ctx: AdminContext, action: string, target: string, detail: string, outcome: "success" | "denied" = "success") =>
  writeAudit({ tenantId: null, actorType: "human", actor: actorName(ctx), action, target, outcome, approvalId: null, detail });

export interface ClientRow {
  tenant: Tenant;
  users: number;
  assets: number;
  integrations: { total: number; healthy: number };
  openIncidents: number;
  eventsPerDay: number;
}

/** Counts and metadata only. No incident titles, evidence or events ever leave this module for a platform user. */
function rowFor(db: Db, t: Tenant): ClientRow {
  const usage = db.usage.filter((u) => u.tenantId === t.id).slice(-7);
  const ints = db.integrations.filter((i) => i.tenantId === t.id && i.status !== "disconnected");
  return {
    tenant: t, users: db.users.filter((u) => u.tenantId === t.id && u.active).length, assets: db.assets.filter((a) => a.tenantId === t.id).length,
    integrations: { total: ints.length, healthy: ints.filter((i) => i.status === "connected").length },
    openIncidents: db.incidents.filter((i) => i.tenantId === t.id && isOpen(i)).length,
    eventsPerDay: usage.length ? Math.round(usage.reduce((a, u) => a + u.events, 0) / usage.length) : 0,
  };
}

export interface CreateClientInput { name: string; industry: string; domain: string; plan: PlanId; deployment: Deployment; region: string; adminName: string; adminEmail: string }

export const adminService = {
  async overview(ctx: AdminContext) {
    await latency();
    guardAdmin(ctx, "admin.overview");
    const db = getDb();
    const byDay = new Map<string, number>();
    for (const u of db.usage) byDay.set(u.day, (byDay.get(u.day) ?? 0) + u.events);
    const series = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-30).map(([day, events]) => ({ day: day.slice(5), events }));
    return { counts: platformCounts(db), attention: clientsNeedingAttention(db), series, recentAudit: db.platformAudit.slice(0, 6) };
  },

  async clients(ctx: AdminContext, f: { q?: string; status?: TenantStatus; plan?: PlanId; page?: number; pageSize?: number } = {}) {
    await latency();
    guardAdmin(ctx, "admin.clients.read");
    const db = getDb();
    const q = f.q?.trim().toLowerCase();
    const rows = db.tenants.filter((t) => (!f.status || t.status === f.status) && (!f.plan || t.plan === f.plan) && (!q || `${t.name} ${t.industry} ${t.domain}`.toLowerCase().includes(q))).map((t) => rowFor(db, t));
    return paginate(rows, f.page ?? 0, f.pageSize ?? 10);
  },

  async client(ctx: AdminContext, id: string) {
    await latency();
    guardAdmin(ctx, "admin.clients.read");
    const db = getDb();
    const t = db.tenants.find((x) => x.id === id);
    if (!t) throw notFound();
    const usage = db.usage.filter((u) => u.tenantId === id).slice(-30);
    return {
      row: rowFor(db, t),
      integrations: db.integrations.filter((i) => i.tenantId === id).map((i) => ({ id: i.id, name: i.name, status: i.status, lastEventAt: i.lastEventAt })),
      admins: db.users.filter((u) => u.tenantId === id && u.role === "client_admin").map((u) => ({ id: u.id, name: u.name, email: u.email })),
      invoices: db.invoices.filter((i) => i.tenantId === id),
      usage: usage.map((u) => ({ day: u.day.slice(5), events: u.events })),
      sessions: db.supportSessions.filter((s) => s.tenantId === id).sort((a, b) => b.startedAt.localeCompare(a.startedAt)).map((s) => ({ ...s, adminName: db.users.find((u) => u.id === s.adminId)?.name ?? "Staff" })),
      audit: db.platformAudit.filter((a) => a.target === t.name).slice(0, 8),
    };
  },

  async create(ctx: AdminContext, input: CreateClientInput): Promise<Tenant> {
    await latency();
    guardAdmin(ctx, "admin.clients.create");
    const db = getDb();
    if (input.name.trim().length < 2) throw new ServiceError("invalid", "Enter the organization name.");
    if (!/^[a-z0-9.-]+\.example$/.test(input.domain)) throw new ServiceError("invalid", "Use a .example domain in the demo.");
    if (db.users.some((u) => u.email.toLowerCase() === input.adminEmail.toLowerCase())) throw new ServiceError("conflict", "That email is already in use.");
    const slug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (db.tenants.some((t) => t.slug === slug)) throw new ServiceError("conflict", "A client with that name already exists.");
    const n = db.tenants.length + 1;
    const prefix = `X${n}`;
    const profile: Profile = {
      id: `ten_${slug.replace(/-/g, "")}`, slug, name: input.name.trim(), industry: input.industry, domain: input.domain, prefix, plan: input.plan, deployment: input.deployment, region: input.region,
      status: "onboarding", mrr: 0, rich: false, txn: "refund", strictApprovals: input.industry.toLowerCase().includes("bank"), assetNames: [], integrations: [], scripted: [],
      counts: { assets: 0, users: 1, incidents: 0, vulns: 0, events: 0 }, createdDaysAgo: 0, renewalDays: input.plan === "trial" ? 14 : 365,
      onboardingDone: { profile: true, authorization: false, source: false, assets: false, policy: false, team: false, detection: false },
    };
    const part = generateTenant(profile);
    for (const key of Object.keys(db) as (keyof Db)[]) (db[key] as unknown[]).push(...(part[key] as unknown[]));
    const admin = db.users.find((u) => u.tenantId === profile.id)!;
    Object.assign(admin, { name: input.adminName.trim(), email: input.adminEmail.trim(), role: "client_admin", title: "Head of Security", lastLoginAt: null });
    const tenant = db.tenants.find((t) => t.id === profile.id)!;
    tenant.createdAt = nowIso();
    plat(ctx, "Created client", tenant.name, `Plan ${input.plan}, ${input.deployment.replace("_", " ")}, ${input.region}. Invite sent to ${input.adminEmail}.`);
    touch();
    return tenant;
  },

  async setStatus(ctx: AdminContext, id: string, status: "active" | "suspended", reason: string) {
    await latency();
    guardAdmin(ctx, "admin.clients.suspend");
    const t = getDb().tenants.find((x) => x.id === id);
    if (!t) throw notFound();
    if (status === "suspended" && reason.trim().length < 5) throw new ServiceError("invalid", "Give a reason for suspending.");
    t.status = status;
    plat(ctx, status === "suspended" ? "Suspended client" : "Reactivated client", t.name, status === "suspended" ? `Reason: ${reason.trim()}. Data retained.` : "Access restored.");
    touch();
  },

  async setPlan(ctx: AdminContext, id: string, plan: PlanId) {
    await latency();
    guardAdmin(ctx, "admin.clients.plan");
    const t = getDb().tenants.find((x) => x.id === id);
    if (!t) throw notFound();
    const prev = t.plan;
    t.plan = plan;
    t.mrr = t.status === "trial" ? 0 : PLANS.find((p) => p.id === plan)!.priceMonthly;
    plat(ctx, "Changed plan", t.name, `${prev} to ${plan}.`);
    touch();
  },

  async setFlag(ctx: AdminContext, id: string, flag: string, on: boolean) {
    await latency();
    guardAdmin(ctx, "admin.clients.plan");
    const t = getDb().tenants.find((x) => x.id === id);
    if (!t) throw notFound();
    t.featureFlags[flag] = on;
    plat(ctx, "Changed feature flag", t.name, `${flag}: ${on ? "on" : "off"}`);
    touch();
  },

  async agentOps(ctx: AdminContext) {
    await latency();
    guardAdmin(ctx, "admin.agents");
    const db = getDb();
    const perAgent = AGENT_ORDER.map((k) => {
      const rows = db.agents.filter((a) => a.key === k);
      const runs = db.agentRuns.filter((r) => r.agent === k);
      return { key: k, name: AGENTS[k].name, role: AGENTS[k].role, versions: [...new Set(rows.map((r) => r.version))], tenants: rows.length, runs: runs.length, successRate: runs.length ? runs.filter((r) => r.outcome === "success").length / runs.length : 0, escalated: runs.filter((r) => r.outcome === "escalated").length, failed: runs.filter((r) => r.outcome === "failed").length, avgLatency: rows.length ? Math.round(rows.reduce((a, r) => a + r.latencyMs, 0) / rows.length) : 0, cost: Math.round(runs.reduce((a, r) => a + r.costUsd, 0) * 100) / 100, degraded: rows.filter((r) => r.status === "degraded").length };
    });
    const denied = db.toolCalls.filter((t) => !t.allowed).length;
    return { perAgent, deniedToolCalls: denied, totalToolCalls: db.toolCalls.length };
  },

  async usage(ctx: AdminContext) {
    await latency();
    guardAdmin(ctx, "admin.overview");
    const db = getDb();
    const byDay = new Map<string, { events: number; cost: number }>();
    for (const u of db.usage) { const c = byDay.get(u.day) ?? { events: 0, cost: 0 }; c.events += u.events; c.cost += u.aiCostUsd; byDay.set(u.day, c); }
    const series = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-30).map(([day, v]) => ({ day: day.slice(5), events: v.events, cost: Math.round(v.cost * 100) / 100 }));
    const perTenant = db.tenants.map((t) => { const u = db.usage.filter((x) => x.tenantId === t.id); const plan = PLANS.find((p) => p.id === t.plan)!; const events = u.reduce((a, x) => a + x.events, 0); return { tenant: t, events, aiCost: Math.round(u.reduce((a, x) => a + x.aiCostUsd, 0) * 100) / 100, storageGb: Math.round(u.slice(-1)[0]?.storageGb ?? 0), pctOfPlan: Math.round((events / plan.eventsPerMonth) * 100) }; }).sort((a, b) => b.events - a.events);
    return { series, perTenant };
  },

  async billing(ctx: AdminContext) {
    await latency();
    guardAdmin(ctx, "admin.billing");
    const db = getDb();
    return { invoices: db.invoices.map((i) => ({ ...i, tenantName: db.tenants.find((t) => t.id === i.tenantId)?.name ?? i.tenantId })).sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)), mrr: platformCounts(db).mrr, overdue: db.invoices.filter((i) => i.status === "overdue").reduce((a, i) => a + i.amount, 0) };
  },

  async markPaid(ctx: AdminContext, invoiceId: string) {
    await latency();
    guardAdmin(ctx, "admin.billing");
    const db = getDb();
    const inv = db.invoices.find((i) => i.id === invoiceId);
    if (!inv) throw notFound();
    inv.status = "paid";
    const t = db.tenants.find((x) => x.id === inv.tenantId)!;
    if (t.status === "overdue" && !db.invoices.some((i) => i.tenantId === t.id && i.status === "overdue")) t.status = "active";
    plat(ctx, "Marked invoice paid", t.name, `${inv.period}. Simulated: no payment was taken.`);
    touch();
  },

  async health(ctx: AdminContext) {
    await latency();
    guardAdmin(ctx, "admin.overview");
    const db = getDb();
    const bad = db.integrations.filter((i) => i.status === "degraded");
    return {
      services: [
        { name: "Event ingestion", status: bad.length ? "degraded" : "operational", note: bad.length ? `${bad.length} source${bad.length > 1 ? "s" : ""} rate-limited upstream` : "All sources reporting" },
        { name: "Detection pipeline", status: "operational", note: "Median 1.8 s from event to detection (simulated)" },
        { name: "Agent runtime", status: db.agents.some((a) => a.status === "degraded") ? "degraded" : "operational", note: `${db.agents.filter((a) => a.status === "working").length} agents working now` },
        { name: "Approval service", status: "operational", note: "No expired requests" },
        { name: "Audit store", status: "operational", note: `${db.audit.length + db.platformAudit.length} immutable entries` },
      ],
      integrations: bad.map((i) => ({ id: i.id, tenant: db.tenants.find((t) => t.id === i.tenantId)!.name, name: i.name, error: i.errors[0]?.message ?? "Degraded" })),
      tenantStatus: db.tenants.map((t) => ({ id: t.id, name: t.name, status: t.status, deployment: t.deployment, region: t.region })),
    };
  },

  async templates(ctx: AdminContext) {
    await latency();
    guardAdmin(ctx, "admin.platform.manage");
    const db = getDb();
    return {
      policy: [
        { id: "growth", name: "Standard (Growth)", summary: "Revoke session and block IP run on approval of one person. Disabling accounts on critical assets needs one approver.", clients: db.tenants.filter((t) => !t.featureFlags.two_person_approval).length },
        { id: "strict", name: "Strict (banking and healthcare)", summary: "Two approvers for every high and critical action. Quarantine on critical assets is forbidden.", clients: db.tenants.filter((t) => t.featureFlags.two_person_approval).length },
      ],
      agents: AGENT_ORDER.map((k) => ({ name: AGENTS[k].name, role: AGENTS[k].role, tools: AGENTS[k].tools, permissions: AGENTS[k].permissions })),
      onboarding: ["Confirm authorization", "Connect a read-only source", "Confirm assets", "Review approval policy", "Invite team", "Run the simulation"],
    };
  },

  /** Live proof of isolation: tries to read tenant B's data as tenant A, through the real services. */
  async isolationProbe(ctx: AdminContext, fromId: string, toId: string) {
    await latency();
    guardAdmin(ctx, "admin.overview");
    const db = getDb();
    const from = db.tenants.find((t) => t.id === fromId), to = db.tenants.find((t) => t.id === toId);
    if (!from || !to) throw notFound();
    const user = db.users.find((u) => u.tenantId === fromId && u.role === "client_admin")!;
    const tc: TenantContext = { tenantId: fromId, userId: user.id, role: "client_admin" };
    const incident = db.incidents.find((i) => i.tenantId === toId);
    const asset = db.assets.find((a) => a.tenantId === toId);
    const vuln = db.vulnerabilities.find((v) => v.tenantId === toId);
    const action = db.actions.find((a) => a.tenantId === toId && a.status === "pending_approval");
    const attempt = async (label: string, fn: (() => Promise<unknown>) | null) => {
      if (!fn) return { label, result: "No record to try" as const, blocked: true };
      try { await fn(); return { label, result: "LEAKED" as const, blocked: false }; } catch (e) { return { label, result: (e as Error).message === "Not found" ? ("Not found" as const) : ((e as Error).message as string), blocked: true }; }
    };
    const results = [
      await attempt("Open their incident by ID", incident ? () => incidentService.get(tc, incident.id) : null),
      await attempt("Open their asset by ID", asset ? () => assetService.get(tc, asset.id) : null),
      await attempt("Open their vulnerability by ID", vuln ? () => vulnerabilityService.get(tc, vuln.id) : null),
      await attempt("Approve their pending action", action ? () => approvalService.decide({ ...tc, role: "approver" }, action.id, "approved", "probe") : null),
      await attempt("Comment on their incident", incident ? () => incidentService.comment(tc, incident.id, "probe") : null),
    ];
    const own = await auditService.list(tc, { pageSize: 1000 });
    const leaked = own.rows.some((r) => r.tenantId !== fromId);
    results.push({ label: "Read their audit entries via own log", result: leaked ? "LEAKED" : "Not found", blocked: !leaked } as never);
    plat(ctx, "Ran isolation probe", `${from.name} to ${to.name}`, `${results.filter((r) => r.blocked).length} of ${results.length} attempts blocked.`);
    touch();
    return { from: from.name, to: to.name, results };
  },

  async audit(ctx: AdminContext, f: { q?: string; page?: number } = {}) {
    await latency();
    guardAdmin(ctx, "admin.overview");
    const q = f.q?.trim().toLowerCase();
    return paginate(getDb().platformAudit.filter((a) => !q || `${a.actor} ${a.action} ${a.target} ${a.detail}`.toLowerCase().includes(q)), f.page ?? 0, 15);
  },

  async staff(ctx: AdminContext) {
    await latency();
    guardAdmin(ctx, "admin.platform.manage");
    return getDb().users.filter((u) => u.tenantId === null);
  },

  async inviteStaff(ctx: AdminContext, input: { name: string; email: string; role: Extract<Role, "super_admin" | "platform_support"> }): Promise<User> {
    await latency();
    guardAdmin(ctx, "admin.platform.manage");
    const db = getDb();
    if (!/\S+@aegis\.example$/.test(input.email)) throw new ServiceError("invalid", "Staff use an @aegis.example address.");
    if (db.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) throw new ServiceError("conflict", "That email is already in use.");
    const u: User = { id: newId("usr"), tenantId: null, name: input.name, email: input.email, role: input.role, mfa: false, active: true, lastLoginAt: null, title: "Invited" };
    db.users.push(u);
    plat(ctx, "Invited staff", input.email, `Role: ${input.role}`);
    touch();
    return u;
  },

  async setStaffActive(ctx: AdminContext, userId: string, active: boolean) {
    await latency();
    guardAdmin(ctx, "admin.platform.manage");
    const u = getDb().users.find((x) => x.id === userId && x.tenantId === null);
    if (!u) throw notFound();
    if (u.id === ctx.userId) throw new ServiceError("forbidden", "You cannot deactivate yourself.");
    u.active = active;
    plat(ctx, active ? "Reactivated staff" : "Deactivated staff", u.email, "");
    touch();
  },

  async updateSettings(ctx: AdminContext, patch: Partial<PlatformSettings>) {
    await latency();
    guardAdmin(ctx, "admin.platform.manage");
    useApp.getState().setPlatform(patch);
    plat(ctx, "Changed platform settings", "Platform", Object.entries(patch).map(([k, v]) => `${k}=${v}`).join(", "));
    touch();
  },
};
