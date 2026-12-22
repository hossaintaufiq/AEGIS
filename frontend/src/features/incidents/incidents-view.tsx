"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Search, ShieldCheck, UserPlus, X } from "lucide-react";
import type { IncidentStatus, Severity } from "@/domain/schemas";
import { can } from "@/domain/permissions";
import { useAction, useService } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { useUrlState } from "@/hooks/use-url-state";
import { incidentService, type IncidentRow } from "@/services/incidents";
import { teamService } from "@/services/workspace";
import { SeverityBadge, StatusBadge, STATUS_LABEL, Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, Input, Select } from "@/components/ui/primitives";
import { DataTable, EmptyState, ErrorPanel, PageHeader, Pagination, TableSkeleton, type Column } from "@/components/shared/common";
import { SEVERITY_ORDER } from "@/lib/selectors";
import { fmtAgo } from "@/lib/format";
import { useApp } from "@/stores/app-store";

const STATUSES = Object.keys(STATUS_LABEL) as IncidentStatus[];
const PAGE_SIZE = 12;

export function IncidentsView({ slug }: { slug: string }) {
  const ctx = useTenantCtx()!;
  const router = useRouter();
  const url = useUrlState();
  const clock = useApp((s) => s.clock);
  const q = url.get("q"), sev = url.get("sev"), status = url.get("status"), owner = url.get("owner");
  const sort = url.get("sort", "createdAt") as "createdAt" | "severity" | "status" | "confidence";
  const dir = url.get("dir", "desc") as "asc" | "desc";
  const page = url.getNum("page", 0);
  const [qDraft, setQDraft] = useState(q);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const { run, busy } = useAction();

  const list = useService(
    () => incidentService.list(ctx, { q, severity: sev ? [sev as Severity] : undefined, status: status ? [status as IncidentStatus] : undefined, ownerId: owner || undefined, sort, dir, page, pageSize: PAGE_SIZE }),
    [ctx.tenantId, ctx.role, q, sev, status, owner, sort, dir, page],
  );
  const team = useService(() => teamService.list(ctx), [ctx.tenantId], can(ctx.role, "team.read"));
  const assignable = useMemo(() => (team.data ?? []).filter((u) => u.active && (u.role === "analyst" || u.role === "client_admin")), [team.data]);
  const canAssign = can(ctx.role, "incident.assign") && !ctx.supportSessionId;

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const onSort = (key: string) => url.set({ sort: key, dir: sort === key && dir === "desc" ? "asc" : "desc" });
  const filtered = !!(q || sev || status || owner);

  const columns: Column<IncidentRow>[] = [
    { key: "id", header: "Incident", cell: (r) => <div className="min-w-0"><p className="font-mono text-xs text-muted">{r.id}</p><p className="max-w-md truncate font-medium">{r.title}</p><p className="max-w-md truncate text-xs text-dim">{r.assetNames.join(", ")}</p></div> },
    { key: "severity", header: "Severity", sortKey: "severity", cell: (r) => <SeverityBadge severity={r.severity} /> },
    { key: "status", header: "Status", sortKey: "status", cell: (r) => <div className="flex flex-col items-start gap-1"><StatusBadge status={r.status} />{r.pendingActions > 0 && <Badge tone="warn">{r.pendingActions} awaiting approval</Badge>}</div> },
    { key: "confidence", header: "Confidence", sortKey: "confidence", className: "tabular", cell: (r) => <span className={r.escalatedUncertain ? "text-warn" : ""}>{r.confidence}%{r.escalatedUncertain ? " (uncertain)" : ""}</span> },
    { key: "owner", header: "Owner", cell: (r) => <span className={r.ownerName ? "" : "text-dim"}>{r.ownerName ?? "Unassigned"}</span> },
    { key: "createdAt", header: "Opened", sortKey: "createdAt", cell: (r) => <span className="text-muted">{fmtAgo(r.createdAt, clock)}</span> },
  ];

  return (
    <>
      <PageHeader title="Incidents" description="Every threat AEGIS has confirmed or escalated, with the evidence behind it." />
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <form className="relative min-w-52 flex-1" role="search" onSubmit={(e) => { e.preventDefault(); url.set({ q: qDraft }); }}>
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-dim" aria-hidden />
            <Input aria-label="Search incidents" placeholder="Search by ID, title or identity" className="pl-8" value={qDraft} onChange={(e) => setQDraft(e.target.value)} onBlur={() => qDraft !== q && url.set({ q: qDraft })} />
          </form>
          <Select aria-label="Filter by severity" className="w-36" value={sev} onChange={(e) => url.set({ sev: e.target.value })}><option value="">All severities</option>{SEVERITY_ORDER.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}</Select>
          <Select aria-label="Filter by status" className="w-44" value={status} onChange={(e) => url.set({ status: e.target.value })}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</Select>
          <Select aria-label="Filter by owner" className="w-40" value={owner} onChange={(e) => url.set({ owner: e.target.value })}><option value="">Any owner</option><option value="unassigned">Unassigned</option>{(team.data ?? []).filter((u) => u.role === "analyst" || u.role === "client_admin").map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
          {filtered && <Button variant="ghost" size="sm" onClick={() => { setQDraft(""); url.set({ q: null, sev: null, status: null, owner: null }); }}><X className="size-3.5" aria-hidden />Clear</Button>}
        </div>

        {selected.size > 0 && canAssign && (
          <div className="flex flex-wrap items-center gap-2 border-b border-line bg-accent-soft px-4 py-2 text-sm" role="region" aria-label="Bulk actions">
            <span className="font-medium">{selected.size} selected</span>
            <UserPlus className="ml-2 size-4 text-accent" aria-hidden />
            <Select aria-label="Assign selected to" className="h-8 w-48" value="" disabled={busy} onChange={async (e) => { const v = e.target.value; if (!v) return; const r = await run(() => incidentService.assign(ctx, [...selected], v === "none" ? null : v), `Updated ${selected.size} incident${selected.size > 1 ? "s" : ""}.`); if (r.ok) setSelected(new Set()); }}>
              <option value="">Assign to...</option><option value="none">Unassign</option>{assignable.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear selection</Button>
          </div>
        )}

        {list.error && !list.data ? <div className="p-4"><ErrorPanel error={list.error} onRetry={list.reload} /></div>
          : !list.data ? <TableSkeleton />
          : list.data.rows.length === 0 ? <div className="p-4"><EmptyState icon={ShieldCheck} title={filtered ? "No incidents match these filters" : "No incidents yet"} body={filtered ? "Try removing a filter." : "When AEGIS confirms a threat it will appear here."} action={filtered ? <Button onClick={() => { setQDraft(""); url.set({ q: null, sev: null, status: null, owner: null }); }}>Clear filters</Button> : undefined} /></div>
          : (<>
            <DataTable caption="Incidents" columns={columns} rows={list.data.rows} rowKey={(r) => r.id} sort={sort} dir={dir} onSort={onSort} rowHref={(r) => `/t/${slug}/incidents/${r.id}`} onRowClick={(r) => router.push(`/t/${slug}/incidents/${r.id}`)}
              selected={canAssign ? selected : undefined} onToggle={canAssign ? toggle : undefined} rowLabel={(r) => r.id} />
            <Pagination page={list.data.page} pageSize={PAGE_SIZE} total={list.data.total} onPage={(p) => url.set({ page: p }, { keepPage: true })} />
          </>)}
      </Card>
    </>
  );
}
