import { beforeEach, describe, expect, it } from "vitest";
import { buildDb } from "@/data";
import { can, PERMISSIONS } from "@/domain/permissions";
import type { TenantContext } from "@/domain/context";
import { useApp } from "@/stores/app-store";
import { approvalService } from "@/services/approvals";
import { incidentService } from "@/services/incidents";
import { assetService, auditService, askService, eventService, reportService, teamService, vulnerabilityService, settingsService, policyService } from "@/services/workspace";

const userOf = (tenantId: string, role: string) => useApp.getState().db.users.find((u) => u.tenantId === tenantId && u.role === role)!;
const ctxFor = (tenantId: string, role: TenantContext["role"] = "client_admin"): TenantContext => ({ tenantId, userId: userOf(tenantId, role).id, role });

beforeEach(() => {
  useApp.setState({ db: buildDb(), dbVersion: 0 });
});

const A = "ten_nodibazar";
const B = "ten_harbourline";

describe("tenant isolation", () => {
  it("lists only the caller's own tenant data", async () => {
    const ctx = ctxFor(A);
    const inc = await incidentService.list(ctx, { pageSize: 1000 });
    expect(inc.total).toBeGreaterThan(0);
    expect(inc.rows.every((i) => i.tenantId === A)).toBe(true);
    expect((await assetService.list(ctx, { pageSize: 1000 })).rows.every((a) => a.tenantId === A)).toBe(true);
    expect((await vulnerabilityService.list(ctx, { pageSize: 1000 })).page.rows.every((v) => v.tenantId === A)).toBe(true);
    expect((await eventService.search(ctx, { pageSize: 1000 })).page.rows.every((e) => e.tenantId === A)).toBe(true);
    expect((await auditService.list(ctx, { pageSize: 1000 })).rows.every((e) => e.tenantId === A)).toBe(true);
    expect((await teamService.list(ctx)).every((u) => u.tenantId === A)).toBe(true);
  });

  it("returns the same not-found for another tenant's id and for an unknown id", async () => {
    const db = useApp.getState().db;
    const foreign = db.incidents.find((i) => i.tenantId === B)!;
    const ctx = ctxFor(A);
    const cross = await incidentService.get(ctx, foreign.id).catch((e) => e);
    const unknown = await incidentService.get(ctx, "INC-ZZ-0000").catch((e) => e);
    expect(cross.code).toBe("not_found");
    expect(unknown.code).toBe("not_found");
    expect(cross.message).toBe(unknown.message);
    const fa = db.assets.find((a) => a.tenantId === B)!;
    expect((await assetService.get(ctx, fa.id).catch((e) => e)).code).toBe("not_found");
    const fv = db.vulnerabilities.find((v) => v.tenantId === B)!;
    expect((await vulnerabilityService.get(ctx, fv.id).catch((e) => e)).code).toBe("not_found");
    const fr = db.reports.find((r) => r.tenantId === B)!;
    expect((await reportService.get(ctx, fr.id).catch((e) => e)).code).toBe("not_found");
  });

  it("search never returns another tenant's rows, even for their exact identifiers", async () => {
    const db = useApp.getState().db;
    const foreignIp = db.events.find((e) => e.tenantId === B)!.id;
    const res = await eventService.search(ctxFor(A), { q: foreignIp });
    expect(res.page.rows).toHaveLength(0);
    const inc = db.incidents.find((i) => i.tenantId === B)!;
    expect((await incidentService.list(ctxFor(A), { q: inc.id })).rows).toHaveLength(0);
  });

  it("cannot write to another tenant's records", async () => {
    const db = useApp.getState().db;
    const foreign = db.incidents.find((i) => i.tenantId === B)!;
    const before = foreign.status;
    await expect(incidentService.setStatus(ctxFor(A), foreign.id, "resolved")).rejects.toMatchObject({ code: "not_found" });
    await expect(incidentService.comment(ctxFor(A), foreign.id, "hello")).rejects.toMatchObject({ code: "not_found" });
    expect(db.incidents.find((i) => i.id === foreign.id)!.status).toBe(before);
    const act = db.actions.find((a) => a.tenantId === B && a.status === "pending_approval")!;
    await expect(approvalService.decide(ctxFor(A, "approver"), act.id, "approved", "x")).rejects.toMatchObject({ code: "not_found" });
    expect(db.actions.find((a) => a.id === act.id)!.status).toBe("pending_approval");
  });

  it("cannot export another tenant's report or audit log", async () => {
    const foreign = useApp.getState().db.incidents.find((i) => i.tenantId === B)!;
    await expect(incidentService.exportReport(ctxFor(A), foreign.id)).rejects.toMatchObject({ code: "not_found" });
    const csv = await auditService.exportCsv(ctxFor(A));
    expect(csv).not.toContain("Harbourline");
  });

  it("Ask AEGIS only cites the caller's tenant", async () => {
    for (const q of ["critical", "assets", "approvals", "week", "integrations", "latest"]) {
      const a = await askService.answer(ctxFor(A), q, "nodibazar");
      for (const c of a.citations) expect(c.href.startsWith("/t/nodibazar/")).toBe(true);
      expect(a.text).not.toMatch(/INC-HB|ast_hb/);
    }
  });

  it("an unknown tenant is not found", async () => {
    await expect(incidentService.list({ tenantId: "ten_nope", userId: "x", role: "client_admin" })).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("permissions", () => {
  it("auditors are read-only", async () => {
    const aud = ctxFor(A, "auditor");
    const inc = (await incidentService.list(aud)).rows[0];
    await expect(incidentService.comment(aud, inc.id, "x")).rejects.toMatchObject({ code: "forbidden" });
    await expect(policyService.setKillSwitch(aud, true)).rejects.toMatchObject({ code: "forbidden" });
    expect(can("auditor", "audit.read")).toBe(true);
    expect(can("auditor", "action.approve")).toBe(false);
  });

  it("only listed roles can approve", () => {
    const approvers = PERMISSIONS.includes("action.approve") && (["super_admin", "platform_support", "client_admin", "analyst", "approver", "auditor"] as const).filter((r) => can(r, "action.approve"));
    expect(approvers).toContain("approver");
    expect(approvers).not.toContain("auditor");
    expect(approvers).not.toContain("platform_support");
  });

  it("platform staff have no data permissions without a support session", () => {
    expect(can("super_admin", "incident.read")).toBe(false);
    expect(can("platform_support", "incident.read")).toBe(false);
  });

  it("a requester cannot approve their own action", async () => {
    const db = useApp.getState().db;
    const act = db.actions.find((a) => a.tenantId === A && a.status === "pending_approval")!;
    const requester = db.users.find((u) => u.id === act.requestedBy)!;
    const ctx: TenantContext = { tenantId: A, userId: requester.id, role: "approver" };
    await expect(approvalService.decide(ctx, act.id, "approved", "self")).rejects.toMatchObject({ code: "forbidden" });
  });

  it("a two-approver action needs two distinct approvers", async () => {
    const db = useApp.getState().db;
    const act = db.actions.find((a) => a.tenantId === B && a.status === "pending_approval" && a.requiredApprovals === 2)!;
    const existing = db.approvals.filter((p) => p.actionId === act.id).map((p) => p.approverId);
    const approvers = db.users.filter((u) => u.tenantId === B && u.role === "approver" && u.id !== act.requestedBy && !existing.includes(u.id));
    expect(approvers.length).toBeGreaterThanOrEqual(2);
    const need = act.requiredApprovals - existing.length;
    for (let k = 0; k < need - 1; k++) await approvalService.decide({ tenantId: B, userId: approvers[k].id, role: "approver" }, act.id, "approved", "ok");
    expect(db.actions.find((a) => a.id === act.id)!.status).toBe("pending_approval");
    await expect(approvalService.decide({ tenantId: B, userId: approvers[0].id, role: "approver" }, act.id, "approved", "again")).rejects.toMatchObject({ code: "conflict" });
    await approvalService.decide({ tenantId: B, userId: approvers[need - 1].id, role: "approver" }, act.id, "approved", "ok");
    expect(db.actions.find((a) => a.id === act.id)!.status).toBe("executed");
  });

  it("the kill switch stops approvals", async () => {
    await policyService.setKillSwitch(ctxFor(A), true);
    const db = useApp.getState().db;
    const act = db.actions.find((a) => a.tenantId === A && a.status === "pending_approval")!;
    const ap = db.users.find((u) => u.tenantId === A && u.role === "approver" && u.id !== act.requestedBy)!;
    await expect(approvalService.decide({ tenantId: A, userId: ap.id, role: "approver" }, act.id, "approved", "x")).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("support sessions", () => {
  it("are read-only and expire", async () => {
    const db = useApp.getState().db;
    const now = useApp.getState().clock;
    db.supportSessions.push({ id: "sup_t", tenantId: A, adminId: "usr_ad2", reason: "test", startedAt: now, expiresAt: new Date(Date.parse(now) + 900000).toISOString(), endedAt: null });
    const ctx: TenantContext = { tenantId: A, userId: "usr_ad2", role: "auditor", supportSessionId: "sup_t" };
    const inc = (await incidentService.list(ctx)).rows[0];
    expect(inc).toBeTruthy();
    await expect(incidentService.comment(ctx, inc.id, "x")).rejects.toMatchObject({ code: "forbidden" });
    useApp.setState({ clock: new Date(Date.parse(now) + 901000).toISOString() });
    await expect(incidentService.list(ctx)).rejects.toMatchObject({ code: "support_session_expired" });
  });

  it("do not reach other tenants", async () => {
    const db = useApp.getState().db;
    const now = useApp.getState().clock;
    db.supportSessions.push({ id: "sup_t2", tenantId: A, adminId: "usr_ad2", reason: "test", startedAt: now, expiresAt: new Date(Date.parse(now) + 900000).toISOString(), endedAt: null });
    const ctx: TenantContext = { tenantId: B, userId: "usr_ad2", role: "auditor", supportSessionId: "sup_t2" };
    await expect(incidentService.list(ctx)).rejects.toMatchObject({ code: "support_session_expired" });
  });
});

describe("settings", () => {
  it("API key secrets are shown once and never stored in full", async () => {
    const { secret, key } = await settingsService.createApiKey(ctxFor(A), "ci");
    expect(secret.startsWith(key.prefix)).toBe(true);
    expect(JSON.stringify(useApp.getState().db)).not.toContain(secret);
  });
});
