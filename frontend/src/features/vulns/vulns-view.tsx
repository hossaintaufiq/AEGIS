"use client";

import Link from "next/link";
import { useState } from "react";
import { Search, X } from "lucide-react";
import type { Severity, Vulnerability } from "@/domain/schemas";
import { can } from "@/domain/permissions";
import { useAction, useService } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { useUrlState } from "@/hooks/use-url-state";
import { vulnerabilityService } from "@/services/workspace";
import { Badge, SeverityBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Input, Select } from "@/components/ui/primitives";
import { DataTable, EmptyState, ErrorPanel, PageHeader, Pagination, Stat, TableSkeleton } from "@/components/shared/common";
import { SEVERITY_ORDER } from "@/lib/selectors";
import { fmtDate } from "@/lib/format";

const STATUS: Record<Vulnerability["status"], string> = { open: "Open", in_progress: "In progress", pending_verification: "Pending verification", verified: "Verified fixed", accepted_risk: "Accepted risk" };

export function VulnsView({ slug }: { slug: string }) {
  const ctx = useTenantCtx()!;
  const url = useUrlState();
  const q = url.get("q"), sev = url.get("sev"), status = url.get("status"), sort = url.get("sort", "riskScore") as "riskScore" | "detectedAt" | "severity", dir = url.get("dir", "desc") as "asc" | "desc", page = url.getNum("page", 0);
  const [draft, setDraft] = useState(q);
  const { data, error, reload } = useService(() => vulnerabilityService.list(ctx, { q, severity: (sev || undefined) as Severity | undefined, status: (status || undefined) as Vulnerability["status"] | undefined, sort, dir, page, pageSize: 12 }), [ctx.tenantId, q, sev, status, sort, dir, page]);
  const filtered = !!(q || sev || status);
  const onSort = (k: string) => url.set({ sort: k, dir: sort === k && dir === "desc" ? "asc" : "desc" });
  return (
    <>
      <PageHeader title="Vulnerabilities" description="Known weaknesses ranked by real risk, not just severity score. Each one says why it is ranked where it is." />
      {data && <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Total" value={data.summary.total} /><Stat label="Open" value={data.summary.open} tone="warn" /><Stat label="Critical, not yet fixed" value={data.summary.critical} tone={data.summary.critical ? "crit" : "ok"} /><Stat label="Verified fixed" value={data.summary.verified} tone="ok" /></div>}
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <form className="relative min-w-52 flex-1" role="search" onSubmit={(e) => { e.preventDefault(); url.set({ q: draft }); }}><Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-dim" aria-hidden /><Input aria-label="Search vulnerabilities" className="pl-8" placeholder="Search by reference or title" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => draft !== q && url.set({ q: draft })} /></form>
          <Select aria-label="Filter by severity" className="w-36" value={sev} onChange={(e) => url.set({ sev: e.target.value })}><option value="">All severities</option>{SEVERITY_ORDER.map((s) => <option key={s} value={s}>{s}</option>)}</Select>
          <Select aria-label="Filter by status" className="w-48" value={status} onChange={(e) => url.set({ status: e.target.value })}><option value="">All statuses</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          {filtered && <Button variant="ghost" size="sm" onClick={() => { setDraft(""); url.set({ q: null, sev: null, status: null }); }}><X className="size-3.5" aria-hidden />Clear</Button>}
        </div>
        {error && !data ? <div className="p-4"><ErrorPanel error={error} onRetry={reload} /></div> : !data ? <TableSkeleton /> : data.page.rows.length === 0 ? <div className="p-4"><EmptyState title="No vulnerabilities match" /></div> : (<>
          <DataTable caption="Vulnerabilities" rows={data.page.rows} rowKey={(r) => r.id} sort={sort} dir={dir} onSort={onSort} rowHref={(r) => `/t/${slug}/vulnerabilities/${r.id}`}
            columns={[
              { key: "title", header: "Vulnerability", cell: (r) => <div className="min-w-0"><p className="font-mono text-xs text-muted">{r.ref}</p><p className="max-w-sm truncate font-medium">{r.title}</p></div> },
              { key: "sev", header: "Severity", sortKey: "severity", cell: (r) => <div className="flex flex-col items-start gap-1"><SeverityBadge severity={r.severity} />{r.exploited && <Badge tone="crit">Exploited in the wild</Badge>}</div> },
              { key: "asset", header: "Asset", cell: (r) => <span className="text-muted">{r.assetName}</span> },
              { key: "risk", header: "Risk", sortKey: "riskScore", className: "tabular", cell: (r) => r.riskScore.toFixed(1) },
              { key: "status", header: "Status", cell: (r) => <Badge tone={r.status === "verified" ? "ok" : r.status === "open" ? "warn" : "neutral"}>{STATUS[r.status]}</Badge> },
              { key: "det", header: "Found", sortKey: "detectedAt", className: "text-muted", cell: (r) => fmtDate(r.detectedAt) },
            ]} />
          <Pagination page={data.page.page} pageSize={12} total={data.page.total} onPage={(p) => url.set({ page: p }, { keepPage: true })} />
        </>)}
      </Card>
      {can(ctx.role, "incident.update") && <span className="sr-only">You can change vulnerability status on its detail page.</span>}
    </>
  );
}

export function VulnDetailView({ slug, id }: { slug: string; id: string }) {
  const ctx = useTenantCtx()!;
  const { data, error, reload } = useService(() => vulnerabilityService.get(ctx, id), [ctx.tenantId, id]);
  const { run, busy } = useAction();
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <TableSkeleton rows={4} />;
  const { vuln: v, asset } = data;
  const canEdit = can(ctx.role, "incident.update") && !ctx.supportSessionId;
  return (
    <>
      <PageHeader back={{ href: `/t/${slug}/vulnerabilities`, label: "All vulnerabilities" }} title={v.title} description={<span className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs">{v.ref}</span><SeverityBadge severity={v.severity} />{v.exploited && <Badge tone="crit">Exploited in the wild</Badge>}<Badge>{STATUS[v.status]}</Badge></span>} />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card><CardHeader title="Why this ranks where it does" /><div className="space-y-2 p-4 text-sm"><p>{v.priorityReason}</p><p className="text-muted">{v.description}</p><p className="tabular text-xs text-dim">Risk score {v.riskScore.toFixed(1)} of 10. Found {fmtDate(v.detectedAt)}.</p></div></Card>
          <Card><CardHeader title="How to fix it" /><ol className="list-decimal space-y-1.5 p-4 pl-9 text-sm">{v.remediation.map((r, i) => <li key={i}>{r}</li>)}</ol></Card>
        </div>
        <div className="space-y-4">
          <Card><CardHeader title="Asset" /><div className="space-y-1 p-4 text-sm"><Link href={`/t/${slug}/assets/${asset.id}`} className="font-medium text-accent hover:underline">{asset.name}</Link><p className="text-muted">{asset.type}, {asset.criticality} criticality</p></div></Card>
          <Card><CardHeader title="Track the fix" /><div className="space-y-2 p-4">
            <Select aria-label="Status" value={v.status} disabled={!canEdit || busy} onChange={(e) => run(() => vulnerabilityService.setStatus(ctx, v.id, e.target.value as Vulnerability["status"]), "Status updated.")}>{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
            {!canEdit && <p className="text-xs text-dim">Your role can view but not change this.</p>}</div></Card>
          {data.relatedIncidents.length > 0 && <Card><CardHeader title="Incidents on this asset" /><ul className="divide-y divide-line">{data.relatedIncidents.map((i) => <li key={i.id} className="px-4 py-2.5 text-sm"><Link href={`/t/${slug}/incidents/${i.id}`} className="hover:underline"><span className="font-mono text-xs">{i.id}</span> {i.title}</Link></li>)}</ul></Card>}
        </div>
      </div>
    </>
  );
}
