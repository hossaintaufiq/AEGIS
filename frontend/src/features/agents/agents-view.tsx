"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { AGENTS } from "@/config/agents";
import { useService } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { agentService } from "@/services/workspace";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/primitives";
import { Graph, nodeStyle } from "@/components/charts/flow";
import { DataTable, ErrorPanel, Meter, PageHeader, TableSkeleton } from "@/components/shared/common";
import { fmtAgo, fmtTime } from "@/lib/format";
import { useApp } from "@/stores/app-store";
import type { Agent } from "@/domain/schemas";

const TONE = { working: "ok", idle: "neutral", waiting: "warn", degraded: "crit" } as const;
const COLOR = { working: "var(--ok)", idle: "var(--line-strong)", waiting: "var(--warn)", degraded: "var(--crit)" } as const;

export function AgentsView({ slug }: { slug: string }) {
  const ctx = useTenantCtx()!;
  const router = useRouter();
  const clock = useApp((s) => s.clock);
  const list = useService(() => agentService.list(ctx), [ctx.tenantId]);
  const { nodes, edges } = useMemo(() => {
    const agents = list.data ?? [];
    const pos: Record<string, [number, number]> = { command: [330, 0], sentinel: [0, 150], pathfinder: [220, 150], vulncore: [440, 150], oracle: [660, 150], investigator: [110, 300], guardian: [330, 300], recovery: [550, 300] };
    const link: [string, string][] = [["command", "sentinel"], ["command", "pathfinder"], ["command", "vulncore"], ["command", "oracle"], ["sentinel", "investigator"], ["pathfinder", "investigator"], ["oracle", "investigator"], ["investigator", "guardian"], ["vulncore", "guardian"], ["guardian", "recovery"]];
    return {
      nodes: agents.map((a) => ({ id: a.key, position: { x: pos[a.key][0], y: pos[a.key][1] }, data: { label: `${a.name}: ${a.status}` }, style: nodeStyle(COLOR[a.status]) })),
      edges: link.map(([s, t]) => ({ id: `${s}-${t}`, source: s, target: t, animated: agents.find((a) => a.key === s)?.status === "working", style: { stroke: "var(--line-strong)" } })),
    };
  }, [list.data]);
  return (
    <>
      <PageHeader title="AI agents" description="Eight specialists, each with a narrow job and a short list of permissions. None of them can run a high-impact action on their own." />
      {list.error && !list.data ? <ErrorPanel error={list.error} onRetry={list.reload} /> : !list.data ? <TableSkeleton rows={8} /> : (<>
        <Card className="mb-4"><CardHeader title="How they work together" description="Command hands work out, specialists report back, Guardian can only propose." />
          <div className="p-3"><Graph nodes={nodes} edges={edges} label="Network graph of eight agents. Command coordinates Sentinel, Pathfinder, VulnCore and Oracle, which feed Investigator, then Guardian, then Recovery. The table below has the same information as text." height={380} onNodeClick={(k) => router.push(`/t/${slug}/agents/${k}`)} /></div></Card>
        <Card><DataTable caption="Agents" rows={list.data} rowKey={(r) => r.id} rowHref={(r) => `/t/${slug}/agents/${r.key}`} columns={[
          { key: "n", header: "Agent", cell: (r) => <div><p className="font-medium">{r.name}</p><p className="text-xs text-dim">{r.role}</p></div> },
          { key: "s", header: "Status", cell: (r) => <Badge tone={TONE[r.status]} dot>{r.status}</Badge> },
          { key: "t", header: "Doing now", cell: (r) => <span className="line-clamp-1 max-w-xs text-muted">{r.currentTask}</span> },
          { key: "r", header: "Success", className: "w-36", cell: (r) => <div className="flex items-center gap-2"><Meter label={`Success rate ${r.name}`} value={r.successRate * 100} tone="ok" /><span className="tabular text-xs">{Math.round(r.successRate * 100)}%</span></div> },
          { key: "q", header: "Queue", className: "tabular", cell: (r) => r.queueDepth },
          { key: "l", header: "Last active", className: "text-muted", cell: (r) => fmtAgo(r.lastActiveAt, clock) },
        ]} /></Card></>)}
    </>
  );
}

export function AgentDetailView({ slug, keyName }: { slug: string; keyName: string }) {
  const ctx = useTenantCtx()!;
  const clock = useApp((s) => s.clock);
  const { data, error, reload } = useService(() => agentService.get(ctx, keyName), [ctx.tenantId, keyName]);
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <TableSkeleton rows={5} />;
  const a = data.agent as Agent & { name: string; role: string; description: string };
  const meta = AGENTS[a.key];
  return (
    <>
      <PageHeader back={{ href: `/t/${slug}/agents`, label: "All agents" }} title={a.name} description={<span>{a.role}. {a.description}</span>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card><CardHeader title="Health" /><dl className="grid grid-cols-2 gap-3 p-4 text-sm">{[["Status", a.status], ["Version", a.version], ["Success rate", `${Math.round(data.successRate * 100)}%`], ["Runs recorded", String(data.runCount)], ["Median latency", `${a.latencyMs} ms`], ["Cost to date", `$${a.costUsd.toFixed(2)}`]].map(([k, v]) => <div key={k}><dt className="text-xs text-dim">{k}</dt><dd className="mt-0.5 capitalize tabular">{v}</dd></div>)}</dl></Card>
        <Card><CardHeader title="Allowed to" action={<ShieldCheck className="size-4 text-ok" aria-hidden />} /><ul className="space-y-1.5 p-4 text-sm">{meta.permissions.map((p) => <li key={p}>{p}</li>)}</ul></Card>
        <Card><CardHeader title="Never allowed to" action={<Lock className="size-4 text-crit" aria-hidden />} /><ul className="space-y-1.5 p-4 text-sm text-muted"><li>Run a high-impact action without approval</li><li>Read data from another organization</li><li>Change its own permissions</li></ul></Card>
      </div>
      <Card className="mt-4"><CardHeader title="Recent runs" /><ul className="divide-y divide-line">
        {data.runs.map((r) => <li key={r.id} className="px-4 py-3 text-sm"><div className="flex flex-wrap items-center gap-2"><span className="tabular text-xs text-dim">{fmtTime(r.startedAt)} · {fmtAgo(r.startedAt, clock)}</span>{r.incidentId && <Link href={`/t/${slug}/incidents/${r.incidentId}`} className="font-mono text-xs text-accent hover:underline">{r.incidentId}</Link>}{r.outcome !== "success" && <Badge tone={r.outcome === "failed" ? "crit" : "warn"}>{r.outcome.replace("_", " ")}</Badge>}<span className="tabular ml-auto text-xs text-dim">{r.confidence}% confidence</span></div><p className="mt-1 text-muted">{r.summary}</p></li>)}
      </ul></Card>
      <Card className="mt-4"><CardHeader title="Tool calls" description="Denied calls show the guardrails working." /><ul className="divide-y divide-line">
        {data.toolCalls.map((t) => <li key={t.id} className="flex flex-wrap gap-x-3 px-4 py-2 text-sm"><span className="font-mono text-xs">{t.tool}</span><span className={t.allowed ? "text-dim" : "text-crit"}>{t.allowed ? "allowed" : t.result}</span></li>)}
      </ul></Card>
    </>
  );
}
