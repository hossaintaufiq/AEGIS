import { ServiceError, notFound, type TenantContext } from "@/domain/context";
import { evaluatePolicy } from "@/domain/policy";
import type {
  ActionKind, Agent, AgentRun, Approval, Asset, Comment, Detection, Evidence, Hypothesis, Incident, IncidentStatus, ResponseAction, SecurityEvent,
  Severity, ToolCall,
} from "@/domain/schemas";
import { SEVERITY_RANK } from "@/lib/selectors";
import { getDb, guardRead, guardWrite, latency, newId, nowIso, paginate, touch, userName, writeAudit, type Page } from "./base";

export interface IncidentFilters {
  q?: string;
  severity?: Severity[];
  status?: IncidentStatus[];
  ownerId?: string;
  sort?: "createdAt" | "severity" | "status" | "updatedAt" | "confidence";
  dir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export interface IncidentRow extends Incident {
  assetNames: string[];
  ownerName: string | null;
  pendingActions: number;
}

export type TimelineKind = "event" | "detection" | "agent" | "action" | "approval" | "comment";
export interface TimelineItem { ts: string; kind: TimelineKind; title: string; detail: string; actor: string; refId: string }

export interface ActionView extends ResponseAction {
  approvals: (Approval & { approverName: string })[];
  assetName: string | null;
  requesterName: string;
}

export interface IncidentDetail {
  incident: Incident;
  ownerName: string | null;
  assets: Asset[];
  evidence: Evidence[];
  hypotheses: Hypothesis[];
  detections: Detection[];
  events: SecurityEvent[];
  timeline: TimelineItem[];
  runs: (AgentRun & { toolCalls: ToolCall[] })[];
  actions: ActionView[];
  related: Incident[];
  comments: (Comment & { authorName: string })[];
}

function scoped(ctx: TenantContext, id: string): Incident {
  const inc = getDb().incidents.find((i) => i.id === id && i.tenantId === ctx.tenantId);
  if (!inc) throw notFound();
  return inc;
}

export function actionViews(tenantId: string, incidentId?: string): ActionView[] {
  const db = getDb();
  return db.actions
    .filter((a) => a.tenantId === tenantId && (!incidentId || a.incidentId === incidentId))
    .map((a) => ({
      ...a,
      approvals: db.approvals.filter((p) => p.actionId === a.id && p.tenantId === tenantId).map((p) => ({ ...p, approverName: userName(p.approverId) })),
      assetName: db.assets.find((x) => x.id === a.assetId)?.name ?? null,
      requesterName: userName(a.requestedBy),
    }));
}

export const incidentService = {
  async list(ctx: TenantContext, f: IncidentFilters = {}): Promise<Page<IncidentRow>> {
    await latency();
    guardRead(ctx, "incident.read");
    const db = getDb();
    const q = f.q?.trim().toLowerCase();
    let rows = db.incidents.filter((i) => i.tenantId === ctx.tenantId);
    if (f.severity?.length) rows = rows.filter((i) => f.severity!.includes(i.severity));
    if (f.status?.length) rows = rows.filter((i) => f.status!.includes(i.status));
    if (f.ownerId) rows = rows.filter((i) => (f.ownerId === "unassigned" ? !i.ownerId : i.ownerId === f.ownerId));
    if (q) rows = rows.filter((i) => `${i.id} ${i.title} ${i.category} ${i.identities.join(" ")}`.toLowerCase().includes(q));
    const dir = f.dir === "asc" ? 1 : -1;
    const key = f.sort ?? "createdAt";
    rows = [...rows].sort((a, b) => {
      if (key === "severity") return (SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]) * dir;
      if (key === "confidence") return (a.confidence - b.confidence) * dir;
      if (key === "status") return a.status.localeCompare(b.status) * dir;
      return a[key].localeCompare(b[key]) * dir;
    });
    const page = paginate(rows, f.page ?? 0, f.pageSize ?? 12);
    return {
      ...page,
      rows: page.rows.map((i) => ({
        ...i,
        assetNames: i.assetIds.map((id) => db.assets.find((a) => a.id === id)?.name ?? id),
        ownerName: i.ownerId ? userName(i.ownerId) : null,
        pendingActions: db.actions.filter((a) => a.incidentId === i.id && a.status === "pending_approval").length,
      })),
    };
  },

  async get(ctx: TenantContext, id: string): Promise<IncidentDetail> {
    await latency();
    guardRead(ctx, "incident.read");
    const db = getDb();
    const incident = scoped(ctx, id);
    const evidence = db.evidence.filter((e) => e.incidentId === id && e.tenantId === ctx.tenantId);
    const detections = db.detections.filter((d) => incident.detectionIds.includes(d.id) && d.tenantId === ctx.tenantId);
    const eventIds = new Set([...detections.flatMap((d) => d.eventIds), ...evidence.flatMap((e) => e.eventIds)]);
    const events = db.events.filter((e) => eventIds.has(e.id) && e.tenantId === ctx.tenantId).sort((a, b) => a.ts.localeCompare(b.ts));
    const runs = db.agentRuns.filter((r) => r.incidentId === id && r.tenantId === ctx.tenantId).sort((a, b) => a.startedAt.localeCompare(b.startedAt)).map((r) => ({ ...r, toolCalls: db.toolCalls.filter((t) => t.runId === r.id) }));
    const actions = actionViews(ctx.tenantId, id);
    const comments = incident.comments.map((c) => ({ ...c, authorName: userName(c.authorId) }));
    const timeline: TimelineItem[] = [
      ...events.map((e) => ({ ts: e.ts, kind: "event" as const, title: e.type.replace(/_/g, " "), detail: `${e.actor} from ${e.ip} (${e.outcome})`, actor: e.source, refId: e.id })),
      ...detections.map((d) => ({ ts: d.ts, kind: "detection" as const, title: `Detection: ${d.rule}`, detail: `Confidence ${d.confidence}%`, actor: "Sentinel", refId: d.id })),
      ...runs.map((r) => ({ ts: r.startedAt, kind: "agent" as const, title: `${r.agent} run`, detail: r.summary, actor: r.agent, refId: r.id })),
      ...actions.map((a) => ({ ts: a.requestedAt, kind: "action" as const, title: `Action proposed: ${a.kind.replace(/_/g, " ")}`, detail: `${a.target} (${a.status.replace(/_/g, " ")})`, actor: "guardian", refId: a.id })),
      ...actions.flatMap((a) => a.approvals.map((p) => ({ ts: p.at, kind: "approval" as const, title: `${p.decision === "approved" ? "Approved" : "Rejected"} by ${p.approverName}`, detail: p.note, actor: p.approverName, refId: p.id }))),
      ...comments.map((c) => ({ ts: c.at, kind: "comment" as const, title: `Comment by ${c.authorName}`, detail: c.text, actor: c.authorName, refId: c.id })),
    ].sort((a, b) => a.ts.localeCompare(b.ts));
    return {
      incident, ownerName: incident.ownerId ? userName(incident.ownerId) : null,
      assets: db.assets.filter((a) => incident.assetIds.includes(a.id) && a.tenantId === ctx.tenantId),
      evidence, hypotheses: db.hypotheses.filter((h) => h.incidentId === id && h.tenantId === ctx.tenantId), detections, events, timeline, runs, actions,
      related: db.incidents.filter((i) => incident.relatedIds.includes(i.id) && i.tenantId === ctx.tenantId), comments,
    };
  },

  async setStatus(ctx: TenantContext, id: string, status: IncidentStatus): Promise<void> {
    await latency();
    guardWrite(ctx, "incident.update");
    const inc = scoped(ctx, id);
    const prev = inc.status;
    inc.status = status;
    inc.updatedAt = nowIso();
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Changed incident status", target: id, outcome: "success", approvalId: null, detail: `${prev} to ${status}` });
    touch();
  },

  async assign(ctx: TenantContext, ids: string[], ownerId: string | null): Promise<void> {
    await latency();
    guardWrite(ctx, "incident.assign");
    const db = getDb();
    if (ownerId && !db.users.some((u) => u.id === ownerId && u.tenantId === ctx.tenantId)) throw new ServiceError("invalid", "Unknown assignee.");
    for (const id of ids) {
      const inc = scoped(ctx, id);
      inc.ownerId = ownerId;
      inc.updatedAt = nowIso();
      if (inc.status === "new" && ownerId) inc.status = "triaging";
      writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Assigned incident", target: id, outcome: "success", approvalId: null, detail: ownerId ? `Assigned to ${userName(ownerId)}` : "Unassigned" });
    }
    touch();
  },

  async comment(ctx: TenantContext, id: string, text: string): Promise<void> {
    await latency();
    guardWrite(ctx, "incident.comment");
    const inc = scoped(ctx, id);
    if (!text.trim()) throw new ServiceError("invalid", "Comment cannot be empty.");
    inc.comments.push({ id: newId("cmt"), authorId: ctx.userId, at: nowIso(), text: text.trim() });
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Commented on incident", target: id, outcome: "success", approvalId: null, detail: text.trim().slice(0, 120) });
    touch();
  },

  async markFalsePositive(ctx: TenantContext, id: string, reason: string): Promise<void> {
    await latency();
    guardWrite(ctx, "incident.false_positive");
    if (reason.trim().length < 5) throw new ServiceError("invalid", "Please give a reason.");
    const db = getDb();
    const inc = scoped(ctx, id);
    inc.status = "false_positive";
    inc.falsePositiveReason = reason.trim();
    inc.updatedAt = nowIso();
    for (const a of db.actions.filter((x) => x.incidentId === id && (x.status === "pending_approval" || x.status === "proposed"))) {
      a.status = "rejected";
      a.outcomeNote = "Withdrawn: incident closed as a false positive.";
    }
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Marked false positive", target: id, outcome: "success", approvalId: null, detail: reason.trim() });
    touch();
  },

  /** Analyst requests a containment action. Policy, not the AI, decides how it is approved. */
  async requestAction(ctx: TenantContext, incidentId: string, kind: ActionKind, assetId: string | null): Promise<ResponseAction> {
    await latency();
    guardWrite(ctx, "action.request");
    const db = getDb();
    const inc = scoped(ctx, incidentId);
    const tenant = db.tenants.find((t) => t.id === ctx.tenantId)!;
    const asset = assetId ? db.assets.find((a) => a.id === assetId && a.tenantId === ctx.tenantId) : db.assets.find((a) => a.id === inc.assetIds[0]);
    if (!asset) throw notFound();
    const policy = db.policies.find((p) => p.tenantId === ctx.tenantId)!;
    const decision = evaluatePolicy(policy, kind, asset.criticality, tenant.killSwitch);
    const requestedAt = nowIso();
    const action: ResponseAction = {
      id: newId("act"), tenantId: ctx.tenantId, incidentId, kind, target: kind === "block_ip" ? (inc.ips[0] ?? asset.ip) : kind === "disable_account" || kind === "revoke_session" || kind === "force_password_reset" ? (inc.identities[0] ?? asset.name) : asset.name, assetId: asset.id,
      risk: kind === "revoke_session" || kind === "block_ip" ? "low" : "medium", blastRadius: `Limited to ${asset.name}.`, reversible: true, rollbackPlan: "Undo from the incident page.",
      reason: `Requested by ${userName(ctx.userId)}.`, policyMode: decision.mode, policyRule: decision.rule,
      status: !decision.allowed ? "blocked_by_policy" : decision.requiredApprovals === 0 ? "executed" : "pending_approval", requestedBy: ctx.userId, requestedAt, expiresAt: new Date(Date.parse(requestedAt) + 86400000).toISOString(),
      requiredApprovals: decision.requiredApprovals, outcomeNote: !decision.allowed ? decision.explanation : null, proposedByAgent: null,
    };
    db.actions.push(action);
    if (action.status === "pending_approval") inc.status = "awaiting_approval";
    inc.updatedAt = requestedAt;
    writeAudit({ tenantId: ctx.tenantId, actorType: "human", actor: userName(ctx.userId), action: "Requested action", target: `${action.id} (${kind})`, outcome: action.status === "blocked_by_policy" ? "denied" : "success", approvalId: null, detail: decision.explanation });
    touch();
    return action;
  },

  async exportReport(ctx: TenantContext, id: string): Promise<string> {
    const d = await incidentService.get(ctx, id);
    const lines = [
      `INCIDENT REPORT ${d.incident.id}`, `Title: ${d.incident.title}`, `Severity: ${d.incident.severity}`, `Status: ${d.incident.status}`, `Confidence: ${d.incident.confidence}%`,
      `Uncertainty: ${d.incident.uncertainty}`, "", "SUMMARY", d.incident.summary, "", "NARRATIVE",
      ...d.incident.narrative.map((n) => `- ${n.text} [evidence: ${n.evidenceIds.join(", ")}]`), "", "EVIDENCE", ...d.evidence.map((e) => `- ${e.id} ${e.kind}: ${e.summary}`), "",
      "ACTIONS", ...d.actions.map((a) => `- ${a.kind} on ${a.target}: ${a.status}`), "", "Demo environment: simulated data.",
    ];
    return lines.join("\n");
  },
};

export type { Agent };
