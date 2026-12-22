import { ServiceError, notFound, type TenantContext } from "@/domain/context";
import { getDb, guardRead, guardWrite, latency, newId, nowIso, touch, userName, writeAudit } from "./base";
import { actionViews, type ActionView } from "./incidents";

export interface ApprovalQueueItem extends ActionView {
  incidentTitle: string;
  /** Minutes left before the request expires, against the demo clock. */
  minutesLeft: number;
  approvalsRemaining: number;
  /** Why this user cannot decide, or null if they can. */
  blockedReason: string | null;
}

export const approvalService = {
  async queue(ctx: TenantContext): Promise<ApprovalQueueItem[]> {
    await latency();
    guardRead(ctx, "incident.read");
    const db = getDb();
    const now = Date.parse(nowIso());
    return actionViews(ctx.tenantId)
      .filter((a) => a.status === "pending_approval")
      .map((a) => {
        const decided = a.approvals.some((p) => p.approverId === ctx.userId);
        return {
          ...a,
          incidentTitle: db.incidents.find((i) => i.id === a.incidentId)?.title ?? a.incidentId,
          minutesLeft: Math.max(0, Math.round((Date.parse(a.expiresAt) - now) / 60000)),
          approvalsRemaining: Math.max(0, a.requiredApprovals - a.approvals.filter((p) => p.decision === "approved").length),
          blockedReason: a.requestedBy === ctx.userId ? "You requested this action, so someone else must approve it." : decided ? "You already decided on this action." : null,
        };
      })
      .sort((a, b) => a.minutesLeft - b.minutesLeft);
  },

  async history(ctx: TenantContext): Promise<ActionView[]> {
    await latency();
    guardRead(ctx, "incident.read");
    return actionViews(ctx.tenantId).filter((a) => a.status !== "pending_approval" && a.status !== "proposed").sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  },

  async decide(ctx: TenantContext, actionId: string, decision: "approved" | "rejected", note: string): Promise<ActionView> {
    await latency();
    guardWrite(ctx, "action.approve");
    const db = getDb();
    const action = db.actions.find((a) => a.id === actionId && a.tenantId === ctx.tenantId);
    if (!action) throw notFound();
    if (db.tenants.find((x) => x.id === ctx.tenantId)?.killSwitch) throw new ServiceError("forbidden", "The kill switch is active. All agent actions are stopped.");
    if (action.status !== "pending_approval") throw new ServiceError("conflict", "This action is no longer waiting for approval.");
    if (action.requestedBy === ctx.userId) throw new ServiceError("forbidden", "You requested this action, so you cannot approve it.");
    if (db.approvals.some((p) => p.actionId === actionId && p.approverId === ctx.userId)) throw new ServiceError("conflict", "You already decided on this action.");
    if (Date.parse(nowIso()) >= Date.parse(action.expiresAt)) throw new ServiceError("conflict", "This request has expired.");

    const apr = { id: newId("apr"), tenantId: ctx.tenantId, actionId, approverId: ctx.userId, decision, at: nowIso(), note: note.trim() || (decision === "approved" ? "Approved." : "Rejected.") };
    db.approvals.push(apr);
    const inc = db.incidents.find((i) => i.id === action.incidentId)!;
    const approvedCount = db.approvals.filter((p) => p.actionId === actionId && p.decision === "approved").length;

    if (decision === "rejected") {
      action.status = "rejected";
      action.outcomeNote = `Rejected by ${userName(ctx.userId)}: ${apr.note}`;
      inc.status = "investigating";
      writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Rejected action", target: `${action.id} (${action.kind})`, outcome: "denied", approvalId: apr.id, detail: apr.note });
    } else if (approvedCount >= action.requiredApprovals) {
      action.status = "executed";
      action.outcomeNote = "Executed after the required approvals. Verification queued.";
      inc.status = "contained";
      writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Approved action", target: `${action.id} (${action.kind})`, outcome: "success", approvalId: apr.id, detail: apr.note });
      writeAudit({ tenantId: ctx.tenantId, actorType: "agent", actor: "Guardian", action: "Executed action", target: `${action.id} (${action.kind})`, outcome: "success", approvalId: apr.id, detail: "Executed after the required approvals. Simulated: no real system was changed." });
    } else {
      writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Approved action (1 of 2)", target: `${action.id} (${action.kind})`, outcome: "pending", approvalId: apr.id, detail: "A second approver is still required." });
    }
    inc.updatedAt = nowIso();
    touch();
    return actionViews(ctx.tenantId).find((a) => a.id === actionId)!;
  },
};
