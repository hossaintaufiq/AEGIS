"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ThreatCategory, Severity } from "@/types";
import { CATEGORY_COLOR, SEVERITY_META, SEVERITIES } from "@/lib/utils/meta";
import { Skeleton } from "@/components/shared/ui";
import { useMounted } from "@/hooks/use-mounted";

const AXIS = { stroke: "#5D6F86", fontSize: 11 };

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { name?: string; value?: number; color?: string; payload?: { fill?: string } }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line bg-raised px-2.5 py-2 text-xs shadow-xl">
      {label && <div className="mb-1 font-medium text-fg">{label}</div>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2 text-muted">
          <span className="size-2 rounded-sm" style={{ background: p.color ?? p.payload?.fill }} />
          <span>{p.name}</span>
          <span className="tabular ml-auto pl-3 font-medium text-fg">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

function Frame({ height, children }: { height: number; children: React.ReactNode }) {
  const mounted = useMounted();
  if (!mounted) return <Skeleton className="w-full" />;
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        {children as React.ReactElement}
      </ResponsiveContainer>
    </div>
  );
}

export function SeverityDonut({
  data,
  onSelect,
  active,
}: {
  data: { severity: Severity; count: number }[];
  onSelect?: (s: Severity | null) => void;
  active?: Severity | null;
}) {
  const total = data.reduce((a, b) => a + b.count, 0);
  const chart = data.map((d) => ({ name: SEVERITY_META[d.severity].label, value: d.count, severity: d.severity, fill: SEVERITY_META[d.severity].hex }));
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative h-44 w-44 shrink-0">
        <Frame height={176}>
          <PieChart>
            <Pie data={chart} dataKey="value" nameKey="name" innerRadius={54} outerRadius={78} paddingAngle={2} stroke="none" onClick={(_, i) => onSelect?.(active === chart[i].severity ? null : chart[i].severity)}>
              {chart.map((c) => (
                <Cell key={c.severity} fill={c.fill} fillOpacity={!active || active === c.severity ? 1 : 0.25} cursor="pointer" />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </Frame>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="tabular text-2xl font-semibold">{total}</span>
          <span className="text-[11px] text-dim">events</span>
        </div>
      </div>
      <ul className="w-full space-y-1.5">
        {SEVERITIES.map((s) => {
          const c = data.find((d) => d.severity === s)?.count ?? 0;
          return (
            <li key={s}>
              <button
                type="button"
                onClick={() => onSelect?.(active === s ? null : s)}
                aria-pressed={active === s}
                className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-raised"
              >
                <span className="size-2 rounded-sm" style={{ background: SEVERITY_META[s].hex }} />
                <span className="text-muted">{SEVERITY_META[s].label}</span>
                <span className="tabular ml-auto font-medium text-fg">{c}</span>
                <span className="tabular w-9 text-right text-dim">{total ? Math.round((c / total) * 100) : 0}%</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function CategoryBars({
  data,
  onSelect,
  active,
}: {
  data: { category: ThreatCategory; count: number }[];
  onSelect?: (c: ThreatCategory | null) => void;
  active?: ThreatCategory | null;
}) {
  const chart = [...data].sort((a, b) => b.count - a.count).map((d) => ({ name: d.category, value: d.count, fill: CATEGORY_COLOR[d.category], category: d.category }));
  return (
    <Frame height={260}>
      <BarChart data={chart} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }}>
        <CartesianGrid horizontal={false} stroke="#1D2B3D" />
        <XAxis type="number" tick={AXIS} axisLine={false} tickLine={false} allowDecimals={false} />
        <YAxis type="category" dataKey="name" width={140} tick={{ ...AXIS, fill: "#91A2B8" }} axisLine={false} tickLine={false} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(57,184,255,0.06)" }} />
        <Bar dataKey="value" name="Events" radius={[0, 3, 3, 0]} barSize={14} onClick={(_, i) => onSelect?.(active === chart[i].category ? null : chart[i].category)}>
          {chart.map((c) => (
            <Cell key={c.name} fill={c.fill} fillOpacity={!active || active === c.category ? 1 : 0.25} cursor="pointer" />
          ))}
        </Bar>
      </BarChart>
    </Frame>
  );
}

export function DetectionTimeline({ data }: { data: { label: string; critical: number; high: number; medium: number; low: number; info: number }[] }) {
  return (
    <Frame height={240}>
      <AreaChart data={data} margin={{ left: -16, right: 8, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#1D2B3D" />
        <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} interval={1} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip content={<ChartTooltip />} />
        {[...SEVERITIES].reverse().map((s) => (
          <Area key={s} type="monotone" dataKey={s} name={SEVERITY_META[s].label} stackId="1" stroke={SEVERITY_META[s].hex} fill={SEVERITY_META[s].hex} fillOpacity={0.28} strokeWidth={1.5} />
        ))}
      </AreaChart>
    </Frame>
  );
}
