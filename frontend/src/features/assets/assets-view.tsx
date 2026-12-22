"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { List, Network, Search, X } from "lucide-react";
import type { Criticality } from "@/domain/schemas";
import { useService } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { useUrlState } from "@/hooks/use-url-state";
import { assetService } from "@/services/workspace";
import { Badge, SeverityBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Input, Select } from "@/components/ui/primitives";
import { Graph, nodeStyle } from "@/components/charts/flow";
import { DataTable, EmptyState, ErrorPanel, PageHeader, Pagination, TableSkeleton } from "@/components/shared/common";
import { fmtDateTime } from "@/lib/format";

const CRIT_TONE = { critical: "crit", high: "high", medium: "warn", low: "neutral" } as const;
const CRIT_COLOR = { critical: "var(--crit)", high: "var(--high)", medium: "var(--warn)", low: "var(--line-strong)" } as const;

export function AssetsView({ slug }: { slug: string }) {
  const ctx = useTenantCtx()!;
  const router = useRouter();
  const url = useUrlState();
  const q = url.get("q"), crit = url.get("crit"), view = url.get("view", "list"), page = url.getNum("page", 0);
  const [draft, setDraft] = useState(q);
  const list = useService(() => assetService.list(ctx, { q, criticality: (crit || undefined) as Criticality | undefined, page, pageSize: 15 }), [ctx.tenantId, q, crit, page]);
  const graph = useService(() => assetService.graph(ctx), [ctx.tenantId], view === "graph");
  const { nodes, edges } = useMemo(() => {
    const assets = graph.data?.assets ?? [];
    const cols = Math.max(3, Math.ceil(Math.sqrt(assets.length * 1.6)));
    return {
      nodes: assets.map((a, i) => ({ id: a.id, position: { x: (i % cols) * 210, y: Math.floor(i / cols) * 110 }, data: { label: `${a.name} (${a.criticality})` }, style: nodeStyle(CRIT_COLOR[a.criticality]) })),
      edges: (graph.data?.edges ?? []).map((e) => ({ id: `${e.from}-${e.to}`, source: e.from, target: e.to, style: { stroke: "var(--line-strong)" } })),
    };
  }, [graph.data]);
  const filtered = !!(q || crit);

  return (
    <>
      <PageHeader title="Assets" description="Everything AEGIS protects, with its criticality, owner and current exposure."
        actions={<div role="group" aria-label="View" className="flex overflow-hidden rounded-md border border-line-strong">
          <button onClick={() => url.set({ view: null })} aria-pressed={view === "list"} className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium ${view === "list" ? "bg-accent text-accent-fg" : "text-muted hover:bg-raised"}`}><List className="size-3.5" aria-hidden />List</button>
          <button onClick={() => url.set({ view: "graph" })} aria-pressed={view === "graph"} className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium ${view === "graph" ? "bg-accent text-accent-fg" : "text-muted hover:bg-raised"}`}><Network className="size-3.5" aria-hidden />Dependency graph</button></div>} />
      {view === "graph" ? (
        graph.error && !graph.data ? <ErrorPanel error={graph.error} onRetry={graph.reload} /> : !graph.data ? <TableSkeleton rows={5} /> : <>
          <Graph nodes={nodes} edges={edges} label={`Dependency graph of ${nodes.length} assets. Arrows point to what an asset depends on. Use the list view for a text version.`} onNodeClick={(id) => router.push(`/t/${slug}/assets/${id}`)} height={540} />
          <p className="mt-2 text-xs text-dim">Arrows point from an asset to what it depends on. Click an asset to open it. Prefer text? Switch to the list.</p></>
      ) : (
        <Card>
          <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
            <form className="relative min-w-52 flex-1" role="search" onSubmit={(e) => { e.preventDefault(); url.set({ q: draft }); }}><Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-dim" aria-hidden /><Input aria-label="Search assets" className="pl-8" placeholder="Search by name, type or address" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => draft !== q && url.set({ q: draft })} /></form>
            <Select aria-label="Filter by criticality" className="w-40" value={crit} onChange={(e) => url.set({ crit: e.target.value })}><option value="">Any criticality</option>{(["critical", "high", "medium", "low"] as const).map((c) => <option key={c} value={c}>{c}</option>)}</Select>
            {filtered && <Button variant="ghost" size="sm" onClick={() => { setDraft(""); url.set({ q: null, crit: null }); }}><X className="size-3.5" aria-hidden />Clear</Button>}
          </div>
          {list.error && !list.data ? <div className="p-4"><ErrorPanel error={list.error} onRetry={list.reload} /></div> : !list.data ? <TableSkeleton /> : list.data.rows.length === 0 ? <div className="p-4"><EmptyState title={filtered ? "No assets match" : "No assets yet"} body={filtered ? undefined : "Connect a source and AEGIS will discover assets."} /></div> : (<>
            <DataTable caption="Assets" rows={list.data.rows} rowKey={(r) => r.id} rowHref={(r) => `/t/${slug}/assets/${r.id}`}
              columns={[
                { key: "name", header: "Asset", cell: (r) => <div><p className="font-medium">{r.name}</p><p className="text-xs text-dim">{r.type}, {r.env}</p></div> },
                { key: "crit", header: "Criticality", cell: (r) => <Badge tone={CRIT_TONE[r.criticality]}>{r.criticality}</Badge> },
                { key: "owner", header: "Owner", cell: (r) => <span className="text-muted">{r.ownerName}</span> },
                { key: "risk", header: "Risk", className: "tabular", cell: (r) => r.riskScore.toFixed(1) },
                { key: "inc", header: "Open incidents", className: "tabular", cell: (r) => r.openIncidents },
                { key: "vul", header: "Open vulnerabilities", className: "tabular", cell: (r) => r.openVulns },
              ]} />
            <Pagination page={list.data.page} pageSize={15} total={list.data.total} onPage={(p) => url.set({ page: p }, { keepPage: true })} /></>)}
        </Card>
      )}
    </>
  );
}

export function AssetDetailView({ slug, id }: { slug: string; id: string }) {
  const ctx = useTenantCtx()!;
  const { data, error, reload } = useService(() => assetService.get(ctx, id), [ctx.tenantId, id]);
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <TableSkeleton rows={4} />;
  const a = data.asset;
  const linkList = (title: string, items: { id: string; name: string }[]) => (
    <Card><CardHeader title={title} />{items.length === 0 ? <p className="p-4 text-sm text-muted">None.</p> : <ul className="divide-y divide-line">{items.map((x) => <li key={x.id} className="px-4 py-2.5 text-sm"><Link href={`/t/${slug}/assets/${x.id}`} className="hover:underline">{x.name}</Link></li>)}</ul>}</Card>
  );
  return (
    <>
      <PageHeader back={{ href: `/t/${slug}/assets`, label: "All assets" }} title={a.name} description={<span className="flex flex-wrap items-center gap-2"><Badge tone={CRIT_TONE[a.criticality]}>{a.criticality} criticality</Badge><span>{a.type}, {a.env}</span><span className="font-mono text-xs">{a.ip}</span></span>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card><CardHeader title="Summary" /><dl className="space-y-2 p-4 text-sm"><div><dt className="text-xs text-dim">Owner</dt><dd>{data.ownerName}</dd></div><div><dt className="text-xs text-dim">Risk score</dt><dd className="tabular">{a.riskScore.toFixed(1)}</dd></div><div><dt className="text-xs text-dim">Open incidents / vulnerabilities</dt><dd className="tabular">{data.incidents.filter((i) => !["resolved", "false_positive"].includes(i.status)).length} / {data.vulnerabilities.filter((v) => v.status === "open" || v.status === "in_progress").length}</dd></div></dl></Card>
        {linkList("Depends on", data.dependsOn)}{linkList("Depended on by", data.dependents)}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="Incidents" /><ul className="divide-y divide-line">{data.incidents.length === 0 && <li className="p-4 text-sm text-muted">No incidents.</li>}{data.incidents.map((i) => <li key={i.id} className="flex items-center gap-2 px-4 py-2.5 text-sm"><SeverityBadge severity={i.severity} /><Link href={`/t/${slug}/incidents/${i.id}`} className="truncate hover:underline">{i.title}</Link></li>)}</ul></Card>
        <Card><CardHeader title="Vulnerabilities" /><ul className="divide-y divide-line">{data.vulnerabilities.length === 0 && <li className="p-4 text-sm text-muted">No vulnerabilities.</li>}{data.vulnerabilities.map((v) => <li key={v.id} className="flex items-center gap-2 px-4 py-2.5 text-sm"><SeverityBadge severity={v.severity} /><Link href={`/t/${slug}/vulnerabilities/${v.id}`} className="truncate hover:underline">{v.title}</Link></li>)}</ul></Card>
      </div>
      <Card className="mt-4"><CardHeader title="Recent events" /><ul className="divide-y divide-line">{data.events.length === 0 && <li className="p-4 text-sm text-muted">No recent events.</li>}{data.events.map((e) => <li key={e.id} className="flex flex-wrap gap-x-3 px-4 py-2 text-sm"><span className="tabular text-xs text-dim">{fmtDateTime(e.ts)}</span><span className="capitalize">{e.type.replace(/_/g, " ")}</span><span className="text-muted">{e.actor}</span></li>)}</ul></Card>
    </>
  );
}
