import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { buildDb } from "@/data";
import * as S from "@/domain/schemas";

const db = buildDb();
const rich = ["ten_nodibazar", "ten_harbourline", "ten_tessaly"];
const of = <T extends { tenantId: string | null }>(rows: T[], t: string) => rows.filter((r) => r.tenantId === t);

describe("dataset shape", () => {
  it("has eight tenants covering every status", () => {
    expect(db.tenants).toHaveLength(8);
    expect(new Set(db.tenants.map((t) => t.status))).toEqual(new Set(["active", "trial", "onboarding", "degraded", "overdue", "suspended"]));
  });

  it("validates every record against its zod schema", () => {
    const pairs: [string, { parse: (x: unknown) => unknown }, unknown[]][] = [
      ["tenants", S.TenantSchema, db.tenants], ["users", S.UserSchema, db.users], ["assets", S.AssetSchema, db.assets],
      ["integrations", S.IntegrationSchema, db.integrations], ["events", S.EventSchema, db.events], ["detections", S.DetectionSchema, db.detections],
      ["incidents", S.IncidentSchema, db.incidents], ["evidence", S.EvidenceSchema, db.evidence], ["hypotheses", S.HypothesisSchema, db.hypotheses],
      ["agents", S.AgentSchema, db.agents], ["agentRuns", S.AgentRunSchema, db.agentRuns], ["toolCalls", S.ToolCallSchema, db.toolCalls],
      ["actions", S.ResponseActionSchema, db.actions], ["approvals", S.ApprovalSchema, db.approvals], ["policies", S.PolicySchema, db.policies],
      ["vulnerabilities", S.VulnerabilitySchema, db.vulnerabilities], ["indicators", S.IndicatorSchema, db.indicators], ["reports", S.ReportSchema, db.reports],
      ["audit", S.AuditEntrySchema, db.audit], ["notifications", S.NotificationSchema, db.notifications], ["apiKeys", S.ApiKeySchema, db.apiKeys],
      ["invoices", S.InvoiceSchema, db.invoices], ["usage", S.UsageRecordSchema, db.usage],
    ];
    for (const [name, schema, rows] of pairs) for (const r of rows) expect(() => schema.parse(r), name).not.toThrow();
  });

  it.each(rich)("rich tenant %s meets the size requirements", (t) => {
    expect(of(db.assets, t).length).toBeGreaterThanOrEqual(40);
    expect(db.users.filter((u) => u.tenantId === t).length).toBeGreaterThanOrEqual(8);
    expect(of(db.integrations, t).length).toBeGreaterThanOrEqual(6);
    expect(of(db.incidents, t).length).toBeGreaterThanOrEqual(25);
    expect(of(db.vulnerabilities, t).length).toBeGreaterThanOrEqual(60);
    expect(of(db.events, t).length).toBeGreaterThanOrEqual(300);
    expect(of(db.agentRuns, t).length).toBeGreaterThan(50);
    expect(of(db.approvals, t).length).toBeGreaterThan(3);
  });

  it.each(rich)("rich tenant %s covers every severity and status, and is not perfect", (t) => {
    const inc = of(db.incidents, t);
    expect(new Set(inc.map((i) => i.severity))).toEqual(new Set(["critical", "high", "medium", "low", "info"]));
    expect(new Set(inc.map((i) => i.status))).toEqual(new Set(["new", "triaging", "investigating", "awaiting_approval", "contained", "resolved", "false_positive"]));
    expect(inc.some((i) => i.escalatedUncertain)).toBe(true);
    const acts = of(db.actions, t);
    expect(acts.some((a) => a.status === "rejected")).toBe(true);
    expect(acts.some((a) => a.status === "failed_rolled_back")).toBe(true);
    expect(of(db.agentRuns, t).some((r) => r.outcome === "escalated")).toBe(true);
    expect(of(db.detections, t).some((d) => d.confidence < 56)).toBe(true);
  });
});

describe("links resolve inside the same tenant", () => {
  const byId = <T extends { id: string; tenantId: string | null }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));
  const events = byId(db.events), assets = byId(db.assets), evidence = byId(db.evidence), incidents = byId(db.incidents), actions = byId(db.actions), users = byId(db.users), runs = byId(db.agentRuns);

  it("evidence, narratives and hypotheses point at real records", () => {
    for (const e of db.evidence) {
      expect(incidents.get(e.incidentId)?.tenantId).toBe(e.tenantId);
      for (const id of e.eventIds) expect(events.get(id)?.tenantId, id).toBe(e.tenantId);
      if (e.assetId) expect(assets.get(e.assetId)?.tenantId).toBe(e.tenantId);
    }
    for (const i of db.incidents) {
      for (const n of i.narrative) for (const id of n.evidenceIds) expect(evidence.get(id)?.incidentId).toBe(i.id);
      for (const id of i.assetIds) expect(assets.get(id)?.tenantId).toBe(i.tenantId);
      for (const id of i.relatedIds) expect(incidents.get(id)?.tenantId).toBe(i.tenantId);
      if (i.ownerId) expect(users.get(i.ownerId)?.tenantId).toBe(i.tenantId);
    }
    for (const h of db.hypotheses) for (const id of [...h.supporting, ...h.contradicting]) expect(evidence.get(id)?.incidentId).toBe(h.incidentId);
    for (const d of db.detections) for (const id of d.eventIds) expect(events.get(id)?.tenantId).toBe(d.tenantId);
  });

  it("actions, approvals and runs are consistent", () => {
    for (const a of db.actions) {
      expect(incidents.get(a.incidentId)?.tenantId).toBe(a.tenantId);
      expect(a.assetId && assets.get(a.assetId)?.tenantId).toBe(a.tenantId);
    }
    for (const ap of db.approvals) {
      const a = actions.get(ap.actionId)!;
      expect(a.tenantId).toBe(ap.tenantId);
      expect(ap.approverId, "requester must not approve").not.toBe(a.requestedBy);
      expect(users.get(ap.approverId)?.tenantId).toBe(ap.tenantId);
    }
    for (const t of db.toolCalls) expect(runs.get(t.runId)?.tenantId).toBe(t.tenantId);
  });

  it("pending actions match awaiting-approval incidents", () => {
    for (const a of db.actions.filter((x) => x.status === "pending_approval")) expect(incidents.get(a.incidentId)?.status).toBe("awaiting_approval");
  });

  it("harbourline requires two approvers on a pending high-impact action", () => {
    const pending = db.actions.filter((a) => a.tenantId === "ten_harbourline" && a.status === "pending_approval");
    expect(pending.some((a) => a.requiredApprovals === 2)).toBe(true);
  });
});

describe("determinism and hygiene", () => {
  it("builds an identical dataset twice", () => {
    expect(JSON.stringify(buildDb())).toBe(JSON.stringify(db));
  });

  it("uses only documentation IP ranges and .example domains", () => {
    const ok = /^(192\.0\.2|198\.51\.100|203\.0\.113)\./;
    for (const e of db.events) expect(e.ip, e.id).toMatch(ok);
    for (const a of db.assets) expect(a.ip).toMatch(ok);
    for (const u of db.users) expect(u.email).toMatch(/\.example$/);
  });

  it("never calls Math.random in source", () => {
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
    for (const f of walk("src").filter((x) => /\.(ts|tsx)$/.test(x))) expect(readFileSync(f, "utf8"), f).not.toMatch(/Math\.random/);
  });
});
