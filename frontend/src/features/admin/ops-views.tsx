"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import { can, ROLE_LABEL } from "@/domain/permissions";
import { useAction, useService } from "@/hooks/use-service";
import { useAdminCtx } from "@/hooks/use-session";
import { adminService } from "@/services/admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Select } from "@/components/ui/primitives";
import { BarsChart, TrendChart } from "@/components/charts/charts";
import { DataTable, ErrorPanel, Meter, PageHeader, Pagination, Stat, TableSkeleton } from "@/components/shared/common";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { fmtNumber, fmtUsd } from "@/lib/utils";
import { useApp } from "@/stores/app-store";
import { MetadataNote, STATUS_TONE } from "./overview-clients";

function useAdm<T>(fn: (c: NonNullable<ReturnType<typeof useAdminCtx>>) => Promise<T>) {
  const ctx = useAdminCtx()!;
  return { ctx, ...useService(() => fn(ctx), [ctx.userId, ctx.role]) };
}

export function AgentOps() {
  const { data, error, reload } = useAdm((c) => adminService.agentOps(c));
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <TableSkeleton rows={8} />;
  return (
    <>
      <PageHeader title="Agent operations" description="How the eight agents are performing across every client. Aggregates only." />
      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Agent runs" value={fmtNumber(data.perAgent.reduce((a, r) => a + r.runs, 0))} /><Stat label="Tool calls" value={fmtNumber(data.totalToolCalls)} /><Stat label="Denied by guardrails" value={data.deniedToolCalls} sub="Policy stopped these" tone="ok" /><Stat label="Agents degraded" value={data.perAgent.reduce((a, r) => a + r.degraded, 0)} tone={data.perAgent.some((r) => r.degraded) ? "warn" : "ok"} /></div>
      <Card><DataTable caption="Agents across the platform" rows={data.perAgent} rowKey={(r) => r.key} columns={[
        { key: "n", header: "Agent", cell: (r) => <div><p className="font-medium">{r.name}</p><p className="text-xs text-dim">{r.role}</p></div> },
        { key: "v", header: "Version", className: "font-mono text-xs", cell: (r) => r.versions.join(", ") },
        { key: "t", header: "Clients", className: "tabular", cell: (r) => r.tenants },
        { key: "r", header: "Runs", className: "tabular", cell: (r) => fmtNumber(r.runs) },
        { key: "s", header: "Success", className: "w-36", cell: (r) => <div className="flex items-center gap-2"><Meter label={`Success ${r.name}`} value={r.successRate * 100} tone="ok" /><span className="tabular text-xs">{Math.round(r.successRate * 100)}%</span></div> },
        { key: "e", header: "Escalated", className: "tabular", cell: (r) => r.escalated },
        { key: "l", header: "Latency", className: "tabular", cell: (r) => `${r.avgLatency} ms` },
        { key: "c", header: "AI cost", className: "tabular", cell: (r) => fmtUsd(r.cost) },
      ]} /></Card>
    </>
  );
}

export function UsageView() {
  const { data, error, reload } = useAdm((c) => adminService.usage(c));
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <TableSkeleton rows={6} />;
  return (
    <>
      <PageHeader title="Usage" description="Events processed and AI cost, per day and per client." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="Events per day" /><div className="p-4"><TrendChart data={data.series} xKey="day" yKey="events" label="Area chart of platform events per day" /></div></Card>
        <Card><CardHeader title="AI cost per day (USD)" /><div className="p-4"><BarsChart data={data.series} xKey="day" yKey="cost" label="Bar chart of AI cost per day in dollars" color="var(--info)" /></div></Card>
      </div>
      <Card className="mt-4"><CardHeader title="By client, last 30 days" /><DataTable caption="Usage by client" rows={data.perTenant} rowKey={(r) => r.tenant.id} rowHref={(r) => `/admin/clients/${r.tenant.id}`} columns={[
        { key: "n", header: "Client", cell: (r) => <span className="font-medium">{r.tenant.name}</span> },
        { key: "e", header: "Events", className: "tabular", cell: (r) => fmtNumber(r.events) },
        { key: "p", header: "Of plan", className: "w-40", cell: (r) => <div className="flex items-center gap-2"><Meter label={`Plan use ${r.tenant.name}`} value={Math.min(100, r.pctOfPlan)} tone={r.pctOfPlan > 85 ? "warn" : "accent"} /><span className="tabular text-xs">{r.pctOfPlan}%</span></div> },
        { key: "s", header: "Storage", className: "tabular", cell: (r) => `${r.storageGb} GB` },
        { key: "c", header: "AI cost", className: "tabular", cell: (r) => fmtUsd(r.aiCost) },
      ]} /></Card>
    </>
  );
}

export function BillingView() {
  const { ctx, data, error, reload } = useAdm((c) => adminService.billing(c));
  const { run, busy } = useAction();
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <TableSkeleton rows={6} />;
  return (
    <>
      <PageHeader title="Billing" description="Invoices and revenue. This is a demo: marking an invoice paid takes no payment." />
      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-3"><Stat label="Monthly recurring revenue" value={fmtUsd(data.mrr)} tone="ok" /><Stat label="Overdue" value={fmtUsd(data.overdue)} tone={data.overdue ? "crit" : "ok"} /><Stat label="Invoices" value={data.invoices.length} /></div>
      <Card><DataTable caption="Invoices" rows={data.invoices} rowKey={(r) => r.id} columns={[
        { key: "c", header: "Client", cell: (r) => <Link href={`/admin/clients/${r.tenantId}`} className="font-medium hover:underline">{r.tenantName}</Link> },
        { key: "p", header: "Period", cell: (r) => r.period },
        { key: "a", header: "Amount", className: "tabular", cell: (r) => fmtUsd(r.amount) },
        { key: "i", header: "Issued", className: "text-muted", cell: (r) => fmtDate(r.issuedAt) },
        { key: "s", header: "Status", cell: (r) => <Badge tone={r.status === "paid" ? "ok" : r.status === "open" ? "warn" : "crit"}>{r.status}</Badge> },
        { key: "x", header: "", cell: (r) => r.status !== "paid" && can(ctx.role, "admin.billing") ? <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => adminService.markPaid(ctx, r.id), "Marked paid.")}>Mark paid</Button> : null },
      ]} /></Card>
    </>
  );
}

export function HealthView() {
  const { data, error, reload } = useAdm((c) => adminService.health(c));
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <TableSkeleton rows={6} />;
  return (
    <>
      <PageHeader title="Platform health" description="Simulated service status, derived from the same data as everything else." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="Services" /><ul className="divide-y divide-line">{data.services.map((s) => <li key={s.name} className="flex items-start gap-3 px-4 py-3 text-sm">{s.status === "operational" ? <CheckCircle2 className="mt-0.5 size-4 text-ok" aria-label="Operational" /> : <XCircle className="mt-0.5 size-4 text-warn" aria-label="Degraded" />}<div><p className="font-medium">{s.name} <span className="font-normal capitalize text-muted">({s.status})</span></p><p className="text-xs text-muted">{s.note}</p></div></li>)}</ul></Card>
        <Card><CardHeader title="Integrations in trouble" /><ul className="divide-y divide-line">{data.integrations.length === 0 && <li className="p-4 text-sm text-muted">All integrations are healthy.</li>}{data.integrations.map((i) => <li key={i.id} className="px-4 py-3 text-sm"><p className="font-medium">{i.tenant}: {i.name}</p><p className="text-xs text-warn">{i.error}</p></li>)}</ul></Card>
      </div>
      <Card className="mt-4"><CardHeader title="Client environments" /><DataTable caption="Client environments" rows={data.tenantStatus} rowKey={(r) => r.id} rowHref={(r) => `/admin/clients/${r.id}`} columns={[
        { key: "n", header: "Client", cell: (r) => <span className="font-medium">{r.name}</span> },
        { key: "s", header: "Status", cell: (r) => <Badge tone={STATUS_TONE[r.status]} dot>{r.status}</Badge> },
        { key: "d", header: "Deployment", className: "capitalize text-muted", cell: (r) => r.deployment.replace("_", " ") },
        { key: "r", header: "Region", className: "text-muted", cell: (r) => r.region },
      ]} /></Card>
    </>
  );
}

export function TemplatesView() {
  const { data, error, reload } = useAdm((c) => adminService.templates(c));
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <TableSkeleton rows={6} />;
  return (
    <>
      <PageHeader title="Templates" description="Defaults applied to new clients. Read-only in the demo." />
      <div className="grid gap-4 lg:grid-cols-2">
        {data.policy.map((p) => <Card key={p.id} className="p-4"><div className="flex items-center justify-between"><h2 className="font-semibold">{p.name}</h2><Badge>{p.clients} clients</Badge></div><p className="mt-2 text-sm text-muted">{p.summary}</p></Card>)}
      </div>
      <Card className="mt-4"><CardHeader title="Agent templates" description="Tools and permissions each agent ships with." /><DataTable caption="Agent templates" rows={data.agents} rowKey={(r) => r.name} columns={[
        { key: "n", header: "Agent", cell: (r) => <div><p className="font-medium">{r.name}</p><p className="text-xs text-dim">{r.role}</p></div> },
        { key: "t", header: "Tools", cell: (r) => <span className="font-mono text-xs text-muted">{r.tools.join(", ")}</span> },
        { key: "p", header: "Permissions", cell: (r) => <span className="text-muted">{r.permissions.join("; ")}</span> },
      ]} /></Card>
      <Card className="mt-4"><CardHeader title="Onboarding checklist" /><ol className="list-decimal space-y-1 p-4 pl-9 text-sm">{data.onboarding.map((s) => <li key={s}>{s}</li>)}</ol></Card>
    </>
  );
}

export function IsolationView() {
  const { ctx, data: tenants } = useAdm(async (c) => (await adminService.clients(c, { pageSize: 50 })).rows.map((r) => r.tenant));
  const platformAudit = useApp((s) => s.db.platformAudit);
  const [from, setFrom] = useState("ten_nodibazar");
  const [to, setTo] = useState("ten_harbourline");
  const [result, setResult] = useState<Awaited<ReturnType<typeof adminService.isolationProbe>> | null>(null);
  const { run, busy } = useAction();
  const blocked = platformAudit.filter((a) => a.action === "Cross-tenant access blocked").length;
  return (
    <>
      <PageHeader title="Tenant isolation" description="Every client's data is separated. Prove it: try to read one client's records as another, through the same code the product uses." />
      <div className="mb-4 grid gap-4 sm:grid-cols-3"><Stat label="Blocked cross-client attempts logged" value={blocked} tone="ok" /><Stat label="Clients" value={tenants?.length ?? 0} /><Stat label="Rule" value="Not found" sub="Other clients' IDs look the same as missing ones" /></div>
      <Card>
        <CardHeader title="Isolation probe" description="Signs in, in effect, as an admin of the first client and goes after the second client's data." />
        <div className="space-y-4 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div><label htmlFor="pf" className="mb-1.5 block text-xs font-medium text-muted">Acting as</label><Select id="pf" className="w-56" value={from} onChange={(e) => setFrom(e.target.value)}>{(tenants ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></div>
            <div><label htmlFor="pt" className="mb-1.5 block text-xs font-medium text-muted">Targeting</label><Select id="pt" className="w-56" value={to} onChange={(e) => setTo(e.target.value)}>{(tenants ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></div>
            <Button variant="primary" loading={busy} disabled={from === to} onClick={async () => { const r = await run(() => adminService.isolationProbe(ctx, from, to)); if (r.ok) setResult(r.value); }}><ShieldCheck className="size-4" aria-hidden />Run probe</Button>
          </div>
          {result && (
            <div role="status"><p className="mb-2 text-sm font-medium">{result.from} tried to reach {result.to}: {result.results.filter((r) => r.blocked).length} of {result.results.length} blocked.</p>
              <ul className="divide-y divide-line rounded-lg border border-line">{result.results.map((r) => <li key={r.label} className="flex items-center gap-3 px-3 py-2.5 text-sm">{r.blocked ? <CheckCircle2 className="size-4 shrink-0 text-ok" aria-label="Blocked" /> : <XCircle className="size-4 shrink-0 text-crit" aria-label="Leaked" />}<span className="flex-1">{r.label}</span><span className={`text-xs ${r.blocked ? "text-muted" : "font-semibold text-crit"}`}>{r.result}</span></li>)}</ul></div>
          )}
        </div>
      </Card>
      <p className="mt-3 text-xs text-dim">{ROLE_LABEL.super_admin} and {ROLE_LABEL.platform_support} accounts hold no client-data permissions at all. The only way in is a support session, which is read-only, time-boxed and logged for the client.</p>
    </>
  );
}

export function PlatformAudit() {
  const ctx = useAdminCtx()!;
  const [page, setPage] = useState(0);
  const { data, error, reload } = useService(() => adminService.audit(ctx, { page }), [ctx.userId, page]);
  return (
    <>
      <PageHeader title="Platform audit" description="Every staff action, support session and blocked access attempt. Entries cannot be edited." />
      <MetadataNote />
      <Card>{error && !data ? <div className="p-4"><ErrorPanel error={error} onRetry={reload} /></div> : !data ? <TableSkeleton /> : (<>
        <DataTable caption="Platform audit log" rows={data.rows} rowKey={(r) => r.id} columns={[
          { key: "t", header: "Time", className: "tabular whitespace-nowrap text-muted", cell: (r) => fmtDateTime(r.ts) },
          { key: "a", header: "Who", cell: (r) => <div><p className="font-medium">{r.actor}</p><p className="text-xs capitalize text-dim">{r.actorType}</p></div> },
          { key: "w", header: "What", cell: (r) => <div><p>{r.action}</p><p className="text-xs text-muted">{r.detail}</p></div> },
          { key: "x", header: "Target", className: "text-muted", cell: (r) => r.target },
          { key: "o", header: "Outcome", cell: (r) => <Badge tone={r.outcome === "success" ? "ok" : r.outcome === "denied" ? "crit" : "warn"}>{r.outcome}</Badge> },
        ]} />
        <Pagination page={data.page} pageSize={15} total={data.total} onPage={setPage} /></>)}</Card>
    </>
  );
}
