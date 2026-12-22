import type { Db } from "@/domain/db";
import { OPEN_STATUSES, type Incident, type Severity } from "@/domain/schemas";

/**
 * Every figure shown in the product is computed here, from the shared dataset.
 * Components never hardcode a metric. Tests assert that screens agree because they share these.
 */

export const SEVERITY_ORDER: Severity[] = ["critical", "high", "medium", "low", "info"];
export const SEVERITY_RANK: Record<Severity, number> = { critical: 5, high: 4, medium: 3, low: 2, info: 1 };

export const isOpen = (i: Incident) => OPEN_STATUSES.includes(i.status);

export function tenantIncidents(db: Db, tenantId: string) {
  return db.incidents.filter((i) => i.tenantId === tenantId);
}

export function openIncidents(db: Db, tenantId: string) {
  return tenantIncidents(db, tenantId).filter(isOpen);
}

export function incidentsBySeverity(db: Db, tenantId: string): Record<Severity, number> {
  const out: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const i of openIncidents(db, tenantId)) out[i.severity] += 1;
  return out;
}

export function pendingApprovals(db: Db, tenantId: string) {
  return db.actions.filter((a) => a.tenantId === tenantId && a.status === "pending_approval");
}

/** Mean minutes from incident creation to first analyst response (first comment), over incidents that have one. */
export function meanTimeToTriageMins(db: Db, tenantId: string): number {
  const gaps: number[] = [];
  for (const i of tenantIncidents(db, tenantId)) {
    const first = [...i.comments].sort((a, b) => a.at.localeCompare(b.at))[0];
    if (first) gaps.push((Date.parse(first.at) - Date.parse(i.createdAt)) / 60000);
  }
  return gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : 0;
}

export function eventsProcessed(db: Db, tenantId: string, days: number): number {
  const rows = db.usage.filter((u) => u.tenantId === tenantId).sort((a, b) => a.day.localeCompare(b.day));
  return rows.slice(-days).reduce((a, r) => a + r.events, 0);
}

export function funnel(db: Db, tenantId: string) {
  const events = eventsProcessed(db, tenantId, 30);
  const detections = db.detections.filter((d) => d.tenantId === tenantId).length;
  const incidents = tenantIncidents(db, tenantId);
  const confirmed = incidents.filter((i) => i.status !== "false_positive");
  const acted = db.actions.filter((a) => a.tenantId === tenantId && a.status === "executed").length;
  return [
    { label: "Events processed", value: events },
    { label: "Detections raised", value: detections },
    { label: "Incidents opened", value: incidents.length },
    { label: "Confirmed threats", value: confirmed.length },
    { label: "Actions executed", value: acted },
  ];
}

export function postureScore(db: Db, tenantId: string) {
  const sev = incidentsBySeverity(db, tenantId);
  const vulns = db.vulnerabilities.filter((v) => v.tenantId === tenantId && (v.status === "open" || v.status === "in_progress"));
  const degraded = db.integrations.filter((i) => i.tenantId === tenantId && i.status !== "connected").length;
  const pending = pendingApprovals(db, tenantId).length;
  const parts = [
    { label: "Open critical incidents", count: sev.critical, weight: 9 },
    { label: "Open high incidents", count: sev.high, weight: 4 },
    { label: "Open critical vulnerabilities", count: vulns.filter((v) => v.severity === "critical").length, weight: 2.5 },
    { label: "Open high vulnerabilities", count: vulns.filter((v) => v.severity === "high").length, weight: 0.8 },
    { label: "Integrations not healthy", count: degraded, weight: 3 },
    { label: "Approvals waiting", count: pending, weight: 1 },
  ].map((p) => ({ ...p, penalty: Math.round(p.count * p.weight * 10) / 10 }));
  const score = Math.max(0, Math.min(100, Math.round(100 - parts.reduce((a, p) => a + p.penalty, 0))));
  return { score, parts };
}

export function topRiskyAssets(db: Db, tenantId: string, n = 6) {
  return db.assets
    .filter((a) => a.tenantId === tenantId)
    .map((a) => {
      const openInc = openIncidents(db, tenantId).filter((i) => i.assetIds.includes(a.id)).length;
      const openVuln = db.vulnerabilities.filter((v) => v.assetId === a.id && (v.status === "open" || v.status === "in_progress")).length;
      return { asset: a, openIncidents: openInc, openVulns: openVuln, score: a.riskScore + openInc * 8 + openVuln * 2 };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}

/** Daily counts of incidents opened over the last `days` days, oldest first. */
export function incidentTrend(db: Db, tenantId: string, nowIso: string, days = 30) {
  const D = 86400000;
  const end = Date.parse(nowIso);
  const rows = Array.from({ length: days }, (_, k) => ({ day: new Date(end - (days - 1 - k) * D).toISOString().slice(5, 10), incidents: 0 }));
  for (const i of tenantIncidents(db, tenantId)) {
    const idx = days - 1 - Math.floor((end - Date.parse(i.createdAt)) / D);
    if (idx >= 0 && idx < days) rows[idx].incidents += 1;
  }
  return rows;
}

/* ---------- Platform (admin) selectors: metadata and counts only ---------- */

export function platformCounts(db: Db) {
  const by = <K extends string>(key: (t: Db["tenants"][number]) => K) => {
    const out: Record<string, number> = {};
    for (const t of db.tenants) out[key(t)] = (out[key(t)] ?? 0) + 1;
    return out;
  };
  const events30 = db.usage.reduce((a, u) => a + u.events, 0);
  return {
    clients: db.tenants.length,
    byStatus: by((t) => t.status),
    byPlan: by((t) => t.plan),
    byDeployment: by((t) => t.deployment),
    mrr: db.tenants.reduce((a, t) => a + (t.status === "suspended" ? 0 : t.mrr), 0),
    eventsIngested: events30,
    openIncidents: db.incidents.filter(isOpen).length,
    agentRuns: db.agentRuns.length,
    aiCost: Math.round(db.usage.reduce((a, u) => a + u.aiCostUsd, 0)),
  };
}

export function clientsNeedingAttention(db: Db) {
  return db.tenants
    .map((t) => {
      const reasons: string[] = [];
      if (t.status === "degraded") reasons.push("Integration degraded");
      if (t.status === "overdue") reasons.push("Payment overdue");
      if (t.status === "onboarding") reasons.push("Onboarding incomplete");
      if (t.status === "trial" && Date.parse(t.renewalAt) - Date.parse("2026-12-22T09:30:00Z") < 7 * 86400000) reasons.push("Trial ending soon");
      const degraded = db.integrations.filter((i) => i.tenantId === t.id && i.status === "degraded").length;
      if (degraded && t.status !== "degraded") reasons.push(`${degraded} integration${degraded > 1 ? "s" : ""} degraded`);
      return { tenant: t, reasons };
    })
    .filter((x) => x.reasons.length > 0);
}
