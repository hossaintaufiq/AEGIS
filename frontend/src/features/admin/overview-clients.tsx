"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { can } from "@/domain/permissions";
import type { PlanId, TenantStatus } from "@/domain/schemas";
import { useService } from "@/hooks/use-service";
import { useAdminCtx } from "@/hooks/use-session";
import { useUrlState } from "@/hooks/use-url-state";
import { adminService } from "@/services/admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Input, Select } from "@/components/ui/primitives";
import { Donut, TrendChart } from "@/components/charts/charts";
import { DataTable, EmptyState, ErrorPanel, PageHeader, Pagination, Stat, TableSkeleton } from "@/components/shared/common";
import { fmtAgo } from "@/lib/format";
import { fmtNumber, fmtUsd } from "@/lib/utils";
import { useApp } from "@/stores/app-store";

export const STATUS_TONE: Record<TenantStatus, "ok" | "info" | "warn" | "crit" | "neutral" | "accent" | "high"> = { active: "ok", trial: "info", onboarding: "accent", degraded: "warn", overdue: "high", suspended: "crit" };

export function MetadataNote() {
  return <p role="note" className="mb-4 rounded-xl border border-line bg-surface px-4 py-2.5 text-xs text-muted">Platform staff see client metadata and counts only. Incidents, evidence and events stay private to each client unless you start a time-boxed, read-only support session.</p>;
}

export function AdminOverview() {
  const ctx = useAdminCtx()!;
  const clock = useApp((s) => s.clock);
  const { data, error, reload } = useService(() => adminService.overview(ctx), [ctx.userId]);
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <TableSkeleton rows={6} />;
  const c = data.counts;
  const palette: Record<string, string> = { active: "var(--ok)", trial: "var(--info)", onboarding: "var(--accent)", degraded: "var(--warn)", overdue: "var(--high)", suspended: "var(--crit)" };
  return (
    <>
      <PageHeader title="Platform overview" description="Health of the whole AEGIS business at a glance." />
      <MetadataNote />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Clients" value={c.clients} href="/admin/clients" /><Stat label="Monthly revenue" value={fmtUsd(c.mrr)} tone="ok" href="/admin/billing" /><Stat label="Events (30 days)" value={fmtNumber(c.eventsIngested)} href="/admin/usage" />
        <Stat label="Open incidents" value={c.openIncidents} sub="across all clients" /><Stat label="AI cost (30 days)" value={fmtUsd(c.aiCost)} href="/admin/usage" />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader title="Events ingested per day" /><div className="p-4"><TrendChart data={data.series} xKey="day" yKey="events" label="Area chart of platform-wide events ingested per day over 30 days" /></div></Card>
        <Card><CardHeader title="Clients by status" /><div className="p-4"><Donut label="Clients by status" data={Object.entries(c.byStatus).map(([k, v]) => ({ name: k[0].toUpperCase() + k.slice(1), value: v, color: palette[k] }))} /></div></Card>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="Needs attention" description="Clients with a problem a person should look at." />
          <ul className="divide-y divide-line">{data.attention.length === 0 && <li className="p-4 text-sm text-muted">Nothing needs attention.</li>}{data.attention.map(({ tenant, reasons }) => <li key={tenant.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm"><Link href={`/admin/clients/${tenant.id}`} className="font-medium hover:underline">{tenant.name}</Link><Badge tone={STATUS_TONE[tenant.status]}>{tenant.status}</Badge><span className="text-xs text-muted">{reasons.join(", ")}</span></li>)}</ul></Card>
        <Card><CardHeader title="Recent platform activity" action={<Link href="/admin/audit" className="text-xs text-accent hover:underline">Full audit</Link>} />
          <ul className="divide-y divide-line">{data.recentAudit.map((a) => <li key={a.id} className="px-4 py-2.5 text-sm"><p><span className="font-medium">{a.actor}</span> {a.action.toLowerCase()} <span className="text-muted">{a.target}</span></p><p className="text-xs text-dim">{fmtAgo(a.ts, clock)}</p></li>)}</ul></Card>
      </div>
    </>
  );
}

export function ClientsList() {
  const ctx = useAdminCtx()!;
  const router = useRouter();
  const url = useUrlState();
  const q = url.get("q"), status = url.get("status"), plan = url.get("plan"), page = url.getNum("page", 0);
  const [draft, setDraft] = useState(q);
  const { data, error, reload } = useService(() => adminService.clients(ctx, { q, status: (status || undefined) as TenantStatus | undefined, plan: (plan || undefined) as PlanId | undefined, page }), [ctx.userId, q, status, plan, page]);
  const filtered = !!(q || status || plan);
  return (
    <>
      <PageHeader title="Clients" description="Every organization on the platform." actions={can(ctx.role, "admin.clients.create") ? <Button variant="primary" asChild><Link href="/admin/clients/new"><Plus className="size-4" aria-hidden />New client</Link></Button> : undefined} />
      <MetadataNote />
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <form className="relative min-w-52 flex-1" role="search" onSubmit={(e) => { e.preventDefault(); url.set({ q: draft }); }}><Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-dim" aria-hidden /><Input aria-label="Search clients" className="pl-8" placeholder="Search by name, industry or domain" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => draft !== q && url.set({ q: draft })} /></form>
          <Select aria-label="Filter by status" className="w-40" value={status} onChange={(e) => url.set({ status: e.target.value })}><option value="">Any status</option>{(["active", "trial", "onboarding", "degraded", "overdue", "suspended"] as const).map((s) => <option key={s} value={s}>{s}</option>)}</Select>
          <Select aria-label="Filter by plan" className="w-36" value={plan} onChange={(e) => url.set({ plan: e.target.value })}><option value="">Any plan</option>{(["trial", "growth", "enterprise"] as const).map((s) => <option key={s} value={s}>{s}</option>)}</Select>
          {filtered && <Button variant="ghost" size="sm" onClick={() => { setDraft(""); url.set({ q: null, status: null, plan: null }); }}><X className="size-3.5" aria-hidden />Clear</Button>}
        </div>
        {error && !data ? <div className="p-4"><ErrorPanel error={error} onRetry={reload} /></div> : !data ? <TableSkeleton /> : data.rows.length === 0 ? <div className="p-4"><EmptyState title="No clients match" /></div> : (<>
          <DataTable caption="Clients" rows={data.rows} rowKey={(r) => r.tenant.id} rowHref={(r) => `/admin/clients/${r.tenant.id}`} onRowClick={(r) => router.push(`/admin/clients/${r.tenant.id}`)} columns={[
            { key: "n", header: "Client", cell: (r) => <div><p className="font-medium">{r.tenant.name}</p><p className="text-xs text-dim">{r.tenant.industry}, {r.tenant.region}</p></div> },
            { key: "s", header: "Status", cell: (r) => <Badge tone={STATUS_TONE[r.tenant.status]} dot>{r.tenant.status}</Badge> },
            { key: "p", header: "Plan", cell: (r) => <span className="capitalize">{r.tenant.plan}</span> },
            { key: "d", header: "Deployment", cell: (r) => <span className="capitalize text-muted">{r.tenant.deployment.replace("_", " ")}</span> },
            { key: "i", header: "Integrations", className: "tabular", cell: (r) => <span className={r.integrations.healthy < r.integrations.total ? "text-warn" : ""}>{r.integrations.healthy}/{r.integrations.total} healthy</span> },
            { key: "u", header: "Users", className: "tabular", cell: (r) => r.users },
            { key: "e", header: "Events/day", className: "tabular", cell: (r) => fmtNumber(r.eventsPerDay) },
            { key: "m", header: "MRR", className: "tabular", cell: (r) => fmtUsd(r.tenant.mrr) },
          ]} />
          <Pagination page={data.page} pageSize={10} total={data.total} onPage={(p) => url.set({ page: p }, { keepPage: true })} /></>)}
      </Card>
    </>
  );
}
