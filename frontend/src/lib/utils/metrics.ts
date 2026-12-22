import type { Agent, Incident, InfrastructureAsset, SecurityEvent, Severity, ThreatCategory, Vulnerability } from "@/types";
import { METRIC_BASELINES } from "@/lib/data/demo-data";
import { CATEGORIES, SEVERITIES } from "@/lib/utils/meta";

export interface MetricValue {
  key: keyof typeof METRIC_BASELINES;
  value: number;
  baseline: number;
  /** Positive delta in these metrics is bad unless `goodWhenUp`. */
  goodWhenUp: boolean;
}

export function computeMetrics(
  events: SecurityEvent[],
  incidents: Incident[],
  assets: InfrastructureAsset[],
  agents: Agent[],
  vulns: Vulnerability[],
): MetricValue[] {
  const b = METRIC_BASELINES;
  return [
    { key: "threats", value: events.length, baseline: b.threats, goodWhenUp: false },
    { key: "incidents", value: incidents.filter((i) => i.status !== "resolved").length, baseline: b.incidents, goodWhenUp: false },
    { key: "assets", value: assets.length, baseline: b.assets, goodWhenUp: true },
    { key: "agents", value: agents.filter((a) => a.status !== "degraded").length, baseline: b.agents, goodWhenUp: true },
    { key: "vulnerabilities", value: vulns.filter((v) => v.status !== "verified").length, baseline: b.vulnerabilities, goodWhenUp: false },
    { key: "contained", value: events.filter((e) => e.status === "contained" || e.status === "resolved").length, baseline: b.contained, goodWhenUp: true },
  ];
}

export function severityCounts(events: SecurityEvent[]): { severity: Severity; count: number }[] {
  return SEVERITIES.map((severity) => ({ severity, count: events.filter((e) => e.severity === severity).length }));
}

export function categoryCounts(events: SecurityEvent[]): { category: ThreatCategory; count: number }[] {
  return CATEGORIES.map((category) => ({ category, count: events.filter((e) => e.category === category).length }));
}

export function targetedAssets(events: SecurityEvent[]): { assetId: string; count: number; critical: number }[] {
  const map = new Map<string, { count: number; critical: number }>();
  for (const e of events) {
    const cur = map.get(e.assetId) ?? { count: 0, critical: 0 };
    cur.count += 1;
    if (e.severity === "critical" || e.severity === "high") cur.critical += 1;
    map.set(e.assetId, cur);
  }
  return [...map.entries()].map(([assetId, v]) => ({ assetId, ...v })).sort((a, b) => b.count - a.count);
}

/** Buckets events into hourly bins ending at `nowIso`, stacked by severity. */
export function detectionTimeline(events: SecurityEvent[], nowIso: string, buckets = 12) {
  const now = new Date(nowIso).getTime();
  const hour = 3_600_000;
  const rows = Array.from({ length: buckets }, (_, i) => {
    const end = now - (buckets - 1 - i) * hour;
    const d = new Date(end);
    return { label: `${String(d.getUTCHours()).padStart(2, "0")}:00`, start: end - hour, end, critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  });
  for (const e of events) {
    const t = new Date(e.timestamp).getTime();
    const row = rows.find((r) => t > r.start && t <= r.end);
    if (row) row[e.severity] += 1;
  }
  return rows.map((r) => ({ label: r.label, critical: r.critical, high: r.high, medium: r.medium, low: r.low, info: r.info }));
}

export function assetOpenVulns(assetId: string, vulns: Vulnerability[]): Vulnerability[] {
  return vulns.filter((v) => v.assetId === assetId && v.status !== "verified");
}
