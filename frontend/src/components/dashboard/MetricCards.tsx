"use client";

import { useMemo } from "react";
import { Bug, Cpu, Server, ShieldAlert, ShieldCheck, Siren, TrendingDown, TrendingUp, Minus, type LucideIcon } from "lucide-react";
import { useAegisStore } from "@/stores/aegis-store";
import { computeMetrics, type MetricValue } from "@/lib/utils/metrics";
import { Tip } from "@/components/shared/Tooltip";
import { SimTag } from "@/components/shared/ui";
import { cn, fmtNumber } from "@/lib/utils/format";

const CONFIG: Record<MetricValue["key"], { label: string; icon: LucideIcon; context: string; tip: string; tint: string }> = {
  threats: { label: "Threats Detected", icon: ShieldAlert, context: "vs. prior 24h", tip: "Security events raised by detection agents across the demo environment. Simulated telemetry.", tint: "text-crit" },
  incidents: { label: "Active Incidents", icon: Siren, context: "open now", tip: "Incidents that are not yet resolved, including contained incidents awaiting verification.", tint: "text-warn" },
  assets: { label: "Assets Monitored", icon: Server, context: "fictional demo assets", tip: "Services discovered by Pathfinder in the demo infrastructure inventory.", tint: "text-accent" },
  agents: { label: "Agents Operational", icon: Cpu, context: "of 8 specialist agents", tip: "Agents that are not in a degraded state. Degraded agents still serve cached data.", tint: "text-ok" },
  vulnerabilities: { label: "Vulnerabilities", icon: Bug, context: "not yet verified fixed", tip: "Fictional demo vulnerability records not yet verified closed by Recovery. These are not real CVEs.", tint: "text-high" },
  contained: { label: "Threats Contained", icon: ShieldCheck, context: "contained or resolved", tip: "Events whose status is contained or resolved.", tint: "text-ok" },
};

function MetricCard({ m, total }: { m: MetricValue; total?: number }) {
  const c = CONFIG[m.key];
  const delta = m.value - m.baseline;
  const up = delta > 0;
  const good = delta === 0 ? null : up === m.goodWhenUp;
  const Trend = delta === 0 ? Minus : up ? TrendingUp : TrendingDown;
  const Icon = c.icon;
  return (
    <div className="group rounded-lg border border-line bg-panel/90 p-4 transition-colors hover:border-accent/30">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-1.5 text-xs text-muted">
          {c.label}
          <Tip text={c.tip} />
        </div>
        <Icon className={cn("size-4", c.tint)} aria-hidden />
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="tabular text-[28px] font-semibold leading-none tracking-tight text-fg">
          {fmtNumber(m.value)}
          {total !== undefined && <span className="text-lg font-medium text-dim">/{total}</span>}
        </span>
        <span
          className={cn("tabular inline-flex items-center gap-0.5 text-xs font-medium", good === null ? "text-muted" : good ? "text-ok" : "text-crit")}
          aria-label={`${delta >= 0 ? "Up" : "Down"} ${Math.abs(delta)} versus baseline`}
        >
          <Trend className="size-3" aria-hidden />
          {delta > 0 ? "+" : ""}
          {delta}
        </span>
      </div>
      <p className="mt-1.5 text-[11px] text-dim">{c.context}</p>
    </div>
  );
}

export function MetricCards() {
  const events = useAegisStore((s) => s.events);
  const incidents = useAegisStore((s) => s.incidents);
  const assets = useAegisStore((s) => s.assets);
  const agents = useAegisStore((s) => s.agents);
  const vulns = useAegisStore((s) => s.vulnerabilities);
  const metrics = useMemo(() => computeMetrics(events, incidents, assets, agents, vulns), [events, incidents, assets, agents, vulns]);

  return (
    <section aria-label="Key metrics">
      <div className="mb-2 flex items-center gap-2 text-[11px] text-dim">
        <SimTag>Simulated metrics</SimTag>
        <span>Derived live from the demo dataset. No customer data.</span>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {metrics.map((m) => (
          <MetricCard key={m.key} m={m} total={m.key === "agents" ? agents.length : undefined} />
        ))}
      </div>
    </section>
  );
}
