"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button, EmptyState, Meter, Panel } from "@/components/shared/ui";
import { CategoryBars, DetectionTimeline, SeverityDonut } from "@/components/charts/charts";
import { Th } from "@/components/shared/table-controls";
import { useAegisStore } from "@/stores/aegis-store";
import { categoryCounts, detectionTimeline, severityCounts, targetedAssets } from "@/lib/utils/metrics";
import { DEMO_INDICATORS } from "@/lib/data/demo-data";
import { CATEGORY_COLOR, SEVERITY_META } from "@/lib/utils/meta";
import { fmtDateTime } from "@/lib/utils/format";
import type { Severity, ThreatCategory } from "@/types";

export default function ThreatIntelligencePage() {
  const router = useRouter();
  const events = useAegisStore((s) => s.events);
  const clock = useAegisStore((s) => s.clock);
  const openDetail = useAegisStore((s) => s.openDetail);
  const [sev, setSev] = useState<Severity | null>(null);
  const [cat, setCat] = useState<ThreatCategory | null>(null);

  const forDonut = useMemo(() => events.filter((e) => !cat || e.category === cat), [events, cat]);
  const forBars = useMemo(() => events.filter((e) => !sev || e.severity === sev), [events, sev]);
  const filtered = useMemo(() => events.filter((e) => (!sev || e.severity === sev) && (!cat || e.category === cat)), [events, sev, cat]);

  const hourKey = clock.slice(0, 13);
  const timeline = useMemo(() => detectionTimeline(filtered, clock, 12), [filtered, hourKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const targeted = useMemo(() => targetedAssets(filtered), [filtered]);
  const maxTargeted = Math.max(1, ...targeted.map((t) => t.count));

  const patterns = useMemo(() => {
    const map = new Map<string, { category: ThreatCategory; assetId: string; count: number; severe: number }>();
    for (const e of filtered) {
      const key = `${e.category}|${e.assetId}`;
      const cur = map.get(key) ?? { category: e.category, assetId: e.assetId, count: 0, severe: 0 };
      cur.count += 1;
      if (e.severity === "critical" || e.severity === "high") cur.severe += 1;
      map.set(key, cur);
    }
    return [...map.values()].filter((p) => p.count >= 2).sort((a, b) => b.severe - a.severe || b.count - a.count).slice(0, 5);
  }, [filtered]);

  const filtering = sev || cat;

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <PageHeader
        title="Threat Intelligence"
        subtitle="Distribution, timing and targeting of detected threats, from the same simulated dataset used across AEGIS."
        actions={
          filtering ? (
            <Button
              size="sm"
              onClick={() => {
                setSev(null);
                setCat(null);
              }}
            >
              <X className="size-3.5" /> Clear filters
              {sev && <span className="rounded bg-raised px-1.5 text-[11px]">{SEVERITY_META[sev].label}</span>}
              {cat && <span className="rounded bg-raised px-1.5 text-[11px]">{cat}</span>}
            </Button>
          ) : (
            <span className="text-xs text-dim">Select a severity or category in the charts to filter.</span>
          )
        }
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Threat distribution by severity" subtitle={cat ? `Filtered to ${cat}` : "All categories"}>
          <SeverityDonut data={severityCounts(forDonut)} active={sev} onSelect={setSev} />
        </Panel>
        <Panel title="Threat category distribution" subtitle={sev ? `Filtered to ${SEVERITY_META[sev].label}` : "All severities"}>
          <CategoryBars data={categoryCounts(forBars)} active={cat} onSelect={setCat} />
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Detection timeline" subtitle="Hourly detections, last 12 hours" className="xl:col-span-2">
          {filtered.length === 0 ? <EmptyState title="No detections for this filter" /> : <DetectionTimeline data={timeline} />}
        </Panel>
        <Panel title="Most targeted assets" subtitle="Click an asset to open it">
          {targeted.length === 0 ? (
            <EmptyState title="No targeted assets" />
          ) : (
            <ul className="space-y-3">
              {targeted.map((t) => (
                <li key={t.assetId}>
                  <button
                    type="button"
                    onClick={() => {
                      openDetail("asset", t.assetId);
                      router.push("/infrastructure");
                    }}
                    className="block w-full rounded-md p-1 text-left hover:bg-raised"
                  >
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-mono text-fg">{t.assetId}</span>
                      <span className="tabular text-muted">
                        {t.count} events · <span className="text-high">{t.critical} high+</span>
                      </span>
                    </div>
                    <Meter value={(t.count / maxTargeted) * 100} color="#39B8FF" label={`${t.assetId} share of events`} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Suspicious behavior patterns" subtitle="Repeated category and asset combinations, ranked by severe events">
          {patterns.length === 0 ? (
            <EmptyState title="No recurring patterns" hint="Patterns need at least two matching events." />
          ) : (
            <ul className="divide-y divide-line">
              {patterns.map((p) => (
                <li key={`${p.category}-${p.assetId}`} className="flex items-center gap-3 py-2.5">
                  <span className="size-2 shrink-0 rounded-sm" style={{ background: CATEGORY_COLOR[p.category] }} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] text-fg">{p.category}</div>
                    <div className="font-mono text-xs text-dim">{p.assetId}</div>
                  </div>
                  <div className="text-right text-xs">
                    <div className="tabular font-medium text-fg">{p.count} events</div>
                    <div className="text-high">{p.severe} high or critical</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Threat indicators" subtitle="Fictional indicators from Oracle's demo feed" bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-[13px]">
              <thead className="border-b border-line">
                <tr>
                  <Th>Type</Th>
                  <Th>Indicator</Th>
                  <Th>Confidence</Th>
                  <Th>First seen</Th>
                </tr>
              </thead>
              <tbody>
                {DEMO_INDICATORS.map((i) => (
                  <tr key={i.id} className="border-b border-line/60 last:border-0" title={i.note}>
                    <td className="whitespace-nowrap px-3 py-2.5 text-muted">{i.type}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-mono text-xs text-fg">{i.value}</div>
                      {i.relatedIncident && <div className="text-[11px] text-dim">{i.relatedIncident}</div>}
                    </td>
                    <td className="tabular px-3 py-2.5">{i.confidence}%</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-dim">{fmtDateTime(i.firstSeen)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
