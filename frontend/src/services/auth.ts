import { DEMO_PASSWORD } from "@/data";
import { ServiceError } from "@/domain/context";
import { isAdminRole } from "@/domain/permissions";
import type { Role, SupportSession } from "@/domain/schemas";
import { useApp, type Session } from "@/stores/app-store";
import { latency, newId, nowIso, touch, writeAudit } from "./base";

const norm = (s: string) => s.trim().toLowerCase();

export const authService = {
  /** Step one: checks credentials. Never reveals which half was wrong. */
  async checkCredentials(email: string, password: string): Promise<{ userId: string }> {
    await latency();
    const db = useApp.getState().db;
    const user = db.users.find((u) => norm(u.email) === norm(email));
    if (!user || password !== DEMO_PASSWORD) throw new ServiceError("invalid", "Email or password is incorrect.");
    return authService.guardUser(user.id);
  },

  guardUser(userId: string): { userId: string } {
    const db = useApp.getState().db;
    const user = db.users.find((u) => u.id === userId)!;
    if (!user.active) throw new ServiceError("forbidden", "This account has been deactivated. Contact your administrator.");
    const tenant = user.tenantId ? db.tenants.find((t) => t.id === user.tenantId) : null;
    if (tenant?.status === "suspended") throw new ServiceError("forbidden", "This workspace is suspended. Contact AEGIS support.");
    return { userId };
  },

  /** Simulated SSO: no password, no MFA prompt, as the identity provider is assumed to have done both. */
  async ssoSignIn(email: string): Promise<{ userId: string }> {
    await latency();
    const user = useApp.getState().db.users.find((u) => norm(u.email) === norm(email));
    if (!user) throw new ServiceError("invalid", "No account is linked to that identity.");
    return authService.guardUser(user.id);
  },

  /** Step two: any six digits pass. This is a simulation and says so on the screen. */
  async verifyMfa(userId: string, code: string): Promise<Session> {
    await latency();
    if (!/^\d{6}$/.test(code)) throw new ServiceError("invalid", "Enter the 6-digit code.");
    return authService.establish(userId);
  },

  establish(userId: string): Session {
    const s = useApp.getState();
    const user = s.db.users.find((u) => u.id === userId)!;
    const session: Session = { userId, role: user.role, tenantId: user.tenantId, supportSessionId: null, adminUserId: null };
    user.lastLoginAt = nowIso();
    writeAudit({ tenantId: user.tenantId, actorType: "human", actor: user.name, action: "Signed in", target: isAdminRole(user.role) ? "Admin portal" : "Client portal", outcome: "success", approvalId: null, detail: "Simulated sign-in." });
    s.setSession(session);
    touch();
    return session;
  },

  signOut(): void {
    const s = useApp.getState();
    if (s.session?.supportSessionId) authService.endSupportSessionSync(s.session.supportSessionId, "Signed out");
    s.setSession(null);
    s.setPendingMfa(null);
  },

  /** Platform staff can switch role/tenant for the demo. Recorded like any other sign-in. */
  switchTo(userId: string): Session {
    const s = useApp.getState();
    if (s.session?.supportSessionId) authService.endSupportSessionSync(s.session.supportSessionId, "Switched account");
    return authService.establish(userId);
  },

  async startSupportSession(adminId: string, tenantId: string, reason: string, minutes: 15 | 30 | 60): Promise<SupportSession> {
    await latency();
    const s = useApp.getState();
    const admin = s.db.users.find((u) => u.id === adminId);
    if (!admin || !isAdminRole(admin.role)) throw new ServiceError("forbidden", "Only platform staff can start support sessions.");
    if (reason.trim().length < 10) throw new ServiceError("invalid", "Give a reason of at least 10 characters.");
    const tenant = s.db.tenants.find((t) => t.id === tenantId);
    if (!tenant) throw new ServiceError("not_found", "Not found");
    if (minutes > s.platform.maxSupportMinutes) throw new ServiceError("invalid", `Platform policy allows at most ${s.platform.maxSupportMinutes} minutes.`);
    const startedAt = nowIso();
    const session: SupportSession = { id: newId("sup"), tenantId, adminId, reason: reason.trim(), startedAt, expiresAt: new Date(Date.parse(startedAt) + minutes * 60000).toISOString(), endedAt: null };
    s.db.supportSessions.push(session);
    const detail = `Read-only, ${minutes} minutes. Reason: ${session.reason}`;
    writeAudit({ tenantId: null, actorType: "human", actor: admin.name, action: "Started support session", target: tenant.name, outcome: "success", approvalId: null, detail });
    writeAudit({ tenantId, actorType: "human", actor: `${admin.name} (AEGIS support)`, action: "Support access session started", target: `${tenant.name} workspace`, outcome: "success", approvalId: null, detail });
    s.setSession({ userId: adminId, role: "auditor", tenantId, supportSessionId: session.id, adminUserId: adminId });
    touch();
    return session;
  },

  endSupportSessionSync(sessionId: string, why: string): void {
    const s = useApp.getState();
    const sess = s.db.supportSessions.find((x) => x.id === sessionId);
    if (!sess || sess.endedAt) return;
    sess.endedAt = nowIso();
    const admin = s.db.users.find((u) => u.id === sess.adminId);
    const tenant = s.db.tenants.find((t) => t.id === sess.tenantId);
    const detail = `${why}. Session ran ${Math.max(0, Math.round((Date.parse(sess.endedAt) - Date.parse(sess.startedAt)) / 60000))} minutes of ${Math.round((Date.parse(sess.expiresAt) - Date.parse(sess.startedAt)) / 60000)}.`;
    writeAudit({ tenantId: null, actorType: "human", actor: admin?.name ?? "Platform staff", action: "Ended support session", target: tenant?.name ?? sess.tenantId, outcome: "success", approvalId: null, detail });
    writeAudit({ tenantId: sess.tenantId, actorType: "human", actor: `${admin?.name ?? "Platform staff"} (AEGIS support)`, action: "Support access session ended", target: `${tenant?.name ?? ""} workspace`, outcome: "success", approvalId: null, detail });
    touch();
  },

  endSupportSession(): Session | null {
    const s = useApp.getState();
    const cur = s.session;
    if (!cur?.supportSessionId) return cur;
    authService.endSupportSessionSync(cur.supportSessionId, "Ended by staff");
    const next: Session = { userId: cur.adminUserId!, role: s.db.users.find((u) => u.id === cur.adminUserId)!.role, tenantId: null, supportSessionId: null, adminUserId: null };
    s.setSession(next);
    return next;
  },

  /** Expires any support session whose time has passed. Called from the clock. */
  expireSupportSessions(): void {
    const s = useApp.getState();
    const now = Date.parse(s.clock);
    for (const sess of s.db.supportSessions) {
      if (!sess.endedAt && now >= Date.parse(sess.expiresAt)) {
        authService.endSupportSessionSync(sess.id, "Expired automatically");
      }
    }
    const cur = s.session;
    if (cur?.supportSessionId) {
      const sess = s.db.supportSessions.find((x) => x.id === cur.supportSessionId);
      if (sess?.endedAt) s.setSession({ userId: cur.adminUserId!, role: s.db.users.find((u) => u.id === cur.adminUserId)!.role, tenantId: null, supportSessionId: null, adminUserId: null });
    }
  },

  /** A signed-in user opened another tenant's URL. Same outcome as an unknown tenant, but the attempt is recorded. */
  recordCrossTenantAttempt(role: Role, userId: string, attemptedSlug: string): void {
    const s = useApp.getState();
    const user = s.db.users.find((u) => u.id === userId);
    const target = s.db.tenants.find((t) => t.slug === attemptedSlug);
    writeAudit({ tenantId: null, actorType: "system", actor: user?.name ?? "Unknown user", action: "Cross-tenant access blocked", target: target?.name ?? attemptedSlug, outcome: "denied", approvalId: null, detail: `${user?.name ?? "A user"} (${role}) tried to open another organization's workspace by URL.` });
    touch();
  },
};
