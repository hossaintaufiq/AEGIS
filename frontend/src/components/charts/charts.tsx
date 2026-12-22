"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const axis = { fontSize: 11, fill: "var(--dim)" } as const;
const tip = { background: "var(--raised)", border: "1px solid var(--line-strong)", borderRadius: 8, fontSize: 12, color: "var(--fg)" } as const;

/** Every chart has a text alternative: a caption that states what it shows. */
export function TrendChart({ data, xKey, yKey, label, color = "var(--accent)", height = 200 }: { data: Record<string, string | number>[]; xKey: string; yKey: string; label: string; color?: string; height?: number }) {
  return (
    <figure aria-label={label} role="img" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
          <defs><linearGradient id={`g-${yKey}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.35} /><stop offset="100%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={28} />
          <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip contentStyle={tip} cursor={{ stroke: "var(--line-strong)" }} />
          <Area type="monotone" dataKey={yKey} stroke={color} strokeWidth={2} fill={`url(#g-${yKey})`} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </figure>
  );
}

export function BarsChart({ data, xKey, yKey, label, color = "var(--accent)", height = 200 }: { data: Record<string, string | number>[]; xKey: string; yKey: string; label: string; color?: string; height?: number }) {
  return (
    <figure aria-label={label} role="img" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={20} />
          <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip contentStyle={tip} cursor={{ fill: "var(--raised)" }} />
          <Bar dataKey={yKey} fill={color} radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}

export function Donut({ data, label, height = 180 }: { data: { name: string; value: number; color: string }[]; label: string; height?: number }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <div className="flex items-center gap-4">
      <figure aria-label={label} role="img" style={{ height, width: height }} className="shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart><Pie data={data} dataKey="value" innerRadius="62%" outerRadius="92%" stroke="var(--surface)" strokeWidth={2} isAnimationActive={false}>{data.map((d) => <Cell key={d.name} fill={d.color} />)}</Pie></PieChart>
        </ResponsiveContainer>
      </figure>
      <ul className="space-y-1.5 text-sm">
        {data.map((d) => <li key={d.name} className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: d.color }} aria-hidden /><span className="text-muted">{d.name}</span><span className="tabular ml-auto pl-4 font-medium">{d.value}</span></li>)}
        <li className="tabular border-t border-line pt-1.5 text-xs text-dim">Total {total}</li>
      </ul>
    </div>
  );
}

export const SEV_COLOR = { critical: "var(--crit)", high: "var(--high)", medium: "var(--warn)", low: "var(--accent)", info: "var(--dim)" } as const;
