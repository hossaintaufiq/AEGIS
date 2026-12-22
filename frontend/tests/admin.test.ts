import { beforeEach, describe, expect, it } from "vitest";
import { buildDb } from "@/data";
import type { AdminContext } from "@/domain/context";
import { adminService } from "@/services/admin";
import { authService } from "@/services/auth";
import { incidentService } from "@/services/incidents";
import { useApp } from "@/stores/app-store";

const sa: AdminContext = { userId: "usr_ad1", role: "super_admin" };
const sup: AdminContext = { userId: "usr_ad2", role: "platform_support" };
beforeEach(() => { useApp.setState({ db: buildDb(), dbVersion: 0, sim: null, session: null }); });

describe("admin portal", () => {
  it("platform support cannot suspend, change plan, create or see billing", async () => {
    await expect(adminService.setStatus(sup, "ten_pelham", "suspended", "no reason")).rejects.toMatchObject({ code: "forbidden" });
    await expect(adminService.setPlan(sup, "ten_pelham", "enterprise")).rejects.toMatchObject({ code: "forbidden" });
    await expect(adminService.billing(sup)).rejects.toMatchObject({ code: "forbidden" });
    await expect(adminService.create(sup, { name: "X Corp", industry: "Retail", domain: "x.example", plan: "trial", deployment: "shared_cloud", region: "eu-west", adminName: "A B", adminEmail: "a@x.example" })).rejects.toMatchObject({ code: "forbidden" });
    expect((await adminService.clients(sup)).total).toBe(8);
  });

  it("client views expose metadata and counts only, never security content", async () => {
    const db = useApp.getState().db;
    const detail = JSON.stringify(await adminService.client(sa, "ten_harbourline")) + JSON.stringify(await adminService.clients(sa, { pageSize: 50 }));
    for (const i of db.incidents.filter((x) => x.tenantId === "ten_harbourline").slice(0, 10)) expect(detail).not.toContain(i.title);
    for (const e of db.events.filter((x) => x.tenantId === "ten_harbourline").slice(0, 20)) expect(detail).not.toContain(e.id);
  });

  it("super admin has no data permission without a support session", async () => {
    await expect(incidentService.list({ tenantId: "ten_harbourline", userId: "usr_ad1", role: "super_admin" })).rejects.toMatchObject({ code: "forbidden" });
  });

  it("suspending blocks writes and sign-in, and reactivating restores them", async () => {
    await expect(adminService.setStatus(sa, "ten_nodibazar", "suspended", "x")).rejects.toMatchObject({ code: "invalid" });
    await adminService.setStatus(sa, "ten_nodibazar", "suspended", "Contract ended.");
    const db = useApp.getState().db;
    const user = db.users.find((u) => u.tenantId === "ten_nodibazar" && u.role === "analyst")!;
    await expect(authService.checkCredentials(user.email, "demo-password")).rejects.toMatchObject({ code: "forbidden" });
    const inc = db.incidents.find((i) => i.tenantId === "ten_nodibazar")!;
    await expect(incidentService.comment({ tenantId: "ten_nodibazar", userId: user.id, role: "analyst" }, inc.id, "hello")).rejects.toMatchObject({ code: "forbidden" });
    await adminService.setStatus(sa, "ten_nodibazar", "active", "");
    await expect(authService.checkCredentials(user.email, "demo-password")).resolves.toBeTruthy();
    expect(db.platformAudit.some((a) => a.action === "Suspended client")).toBe(true);
  });

  it("isolation probe blocks every cross-tenant attempt and is audited", async () => {
    const r = await adminService.isolationProbe(sa, "ten_nodibazar", "ten_harbourline");
    expect(r.results.length).toBeGreaterThanOrEqual(5);
    expect(r.results.every((x) => x.blocked)).toBe(true);
    expect(useApp.getState().db.platformAudit[0].action).toBe("Ran isolation probe");
  });

  it("creates a client that can onboard, with its own isolated empty workspace", async () => {
    const t = await adminService.create(sa, { name: "Orchard Freight", industry: "Logistics", domain: "orchard.example", plan: "growth", deployment: "shared_cloud", region: "eu-west", adminName: "Mira Okafor", adminEmail: "mira.okafor@orchard.example" });
    const db = useApp.getState().db;
    expect(t.status).toBe("onboarding");
    expect(db.users.find((u) => u.email === "mira.okafor@orchard.example")!.role).toBe("client_admin");
    expect(db.agents.filter((a) => a.tenantId === t.id)).toHaveLength(8);
    expect(db.incidents.filter((i) => i.tenantId === t.id)).toHaveLength(0);
    await expect(adminService.create(sa, { name: "Orchard Freight", industry: "Logistics", domain: "orchard.example", plan: "growth", deployment: "shared_cloud", region: "eu-west", adminName: "x y", adminEmail: "other@orchard.example" })).rejects.toMatchObject({ code: "conflict" });
    await expect(adminService.create(sa, { name: "Bad Domain", industry: "Retail", domain: "real-company.com", plan: "trial", deployment: "shared_cloud", region: "eu-west", adminName: "x y", adminEmail: "z@bad.example" })).rejects.toMatchObject({ code: "invalid" });
  });

  it("support session lifecycle writes both audit logs and expires", async () => {
    const s = await authService.startSupportSession("usr_ad2", "ten_harbourline", "Investigating delayed export feed.", 15);
    const db = useApp.getState().db;
    expect(db.platformAudit[0].action).toBe("Started support session");
    expect(db.audit.some((a) => a.tenantId === "ten_harbourline" && a.action === "Support access session started")).toBe(true);
    expect(useApp.getState().session).toMatchObject({ supportSessionId: s.id, role: "auditor" });
    useApp.setState({ clock: new Date(Date.parse(useApp.getState().clock) + 16 * 60000).toISOString() });
    authService.expireSupportSessions();
    expect(db.supportSessions.find((x) => x.id === s.id)!.endedAt).not.toBeNull();
    expect(useApp.getState().session?.supportSessionId).toBeNull();
    await expect(authService.startSupportSession("usr_ad2", "ten_harbourline", "short", 15)).rejects.toMatchObject({ code: "invalid" });
    await expect(authService.startSupportSession("usr_NB1", "ten_harbourline", "A perfectly fine reason", 15)).rejects.toMatchObject({ code: "forbidden" });
  });
});
