"use client";

import { useState } from "react";
import { Search, X } from "lucide-react";
import { useService } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { useUrlState } from "@/hooks/use-url-state";
import { eventService, type EventFilters } from "@/services/workspace";
import type { Severity } from "@/domain/schemas";
import { SeverityBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, CardHeader, Input, Select } from "@/components/ui/primitives";
import { BarsChart } from "@/components/charts/charts";
import { DataTable, EmptyState, ErrorPanel, PageHeader, Pagination, TableSkeleton } from "@/components/shared/common";
import { fmtDateTime } from "@/lib/format";
import { fmtNumber } from "@/lib/utils";
import type { SecurityEvent } from "@/domain/schemas";

export function EventsView() {
  const ctx = useTenantCtx()!;
  const url = useUrlState();
  const q = url.get("q"), range = url.get("range", "30d") as EventFilters["range"], source = url.get("source"), type = url.get("type"), sev = url.get("sev");
  const page = url.getNum("page", 0);
  const [draft, setDraft] = useState(q);
  const [open, setOpen] = useState<SecurityEvent | null>(null);
  const { data, error, reload } = useService(() => eventService.search(ctx, { q, range, source: source || undefined, type: type || undefined, severity: (sev || undefined) as Severity | undefined, page, pageSize: 15 }), [ctx.tenantId, q, range, source, type, sev, page]);
  const filtered = !!(q || source || type || sev);

  return (
    <>
      <PageHeader title="Events" description="Normalized activity from every connected source. Search, filter, and open any event to see the raw record." />
      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <Card className="self-start">
          <CardHeader title="Filters" />
          <div className="space-y-4 p-3 text-sm">
            {(["source", "type", "severity"] as const).map((f) => {
              const facet = data?.facets[f] ?? {};
              const cur = f === "severity" ? sev : f === "source" ? source : type;
              const key = f === "severity" ? "sev" : f;
              return (
                <fieldset key={f}><legend className="mb-1.5 text-xs font-medium capitalize text-muted">{f}</legend>
                  <ul className="space-y-0.5">{Object.entries(facet).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, n]) => (
                    <li key={k}><button onClick={() => url.set({ [key]: cur === k ? null : k })} aria-pressed={cur === k} className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs ${cur === k ? "bg-accent-soft text-accent" : "text-muted hover:bg-raised"}`}><span className="truncate capitalize">{k.replace(/_/g, " ")}</span><span className="tabular">{fmtNumber(n)}</span></button></li>
                  ))}</ul></fieldset>
              );
            })}
          </div>
        </Card>
        <div className="min-w-0 space-y-4">
          <Card>
            <div className="flex flex-wrap items-center gap-2 p-3">
              <form className="relative min-w-52 flex-1" role="search" onSubmit={(e) => { e.preventDefault(); url.set({ q: draft }); }}>
                <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-dim" aria-hidden />
                <Input aria-label="Search events" className="pl-8" placeholder="Search by identity, address, type or event ID" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => draft !== q && url.set({ q: draft })} />
              </form>
              <Select aria-label="Time range" className="w-36" value={range} onChange={(e) => url.set({ range: e.target.value })}><option value="24h">Last 24 hours</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option></Select>
              {filtered && <Button variant="ghost" size="sm" onClick={() => { setDraft(""); url.set({ q: null, source: null, type: null, sev: null }); }}><X className="size-3.5" aria-hidden />Clear</Button>}
            </div>
            {data && <div className="border-t border-line px-3 pb-2 pt-3"><BarsChart data={data.histogram} xKey="label" yKey="count" label="Bar chart of matching events over the selected range" height={110} /></div>}
          </Card>
          <Card>
            {error && !data ? <div className="p-4"><ErrorPanel error={error} onRetry={reload} /></div> : !data ? <TableSkeleton /> : data.page.rows.length === 0 ? <div className="p-4"><EmptyState title="No events match" body="Try widening the time range or clearing a filter." /></div> : (
              <>
                <p className="border-b border-line px-4 py-2 text-xs text-muted"><span className="tabular">{fmtNumber(data.page.total)}</span> matching events. <span className="tabular">{fmtNumber(data.indexed)}</span> kept in this demo dataset; production volumes are far higher.</p>
                <DataTable caption="Events" rows={data.page.rows} rowKey={(r) => r.id} onRowClick={setOpen}
                  columns={[
                    { key: "ts", header: "Time", className: "tabular whitespace-nowrap text-muted", cell: (r) => fmtDateTime(r.ts) },
                    { key: "type", header: "Event", cell: (r) => <button className="text-left font-medium capitalize hover:underline" onClick={() => setOpen(r)}>{r.type.replace(/_/g, " ")}</button> },
                    { key: "actor", header: "Actor", cell: (r) => <span className="text-muted">{r.actor}</span> },
                    { key: "ip", header: "Address", cell: (r) => <span className="font-mono text-xs">{r.ip}</span> },
                    { key: "source", header: "Source", cell: (r) => <span className="text-muted">{r.source.replace(/_/g, " ")}</span> },
                    { key: "sev", header: "Severity", cell: (r) => <SeverityBadge severity={r.severity} /> },
                  ]} />
                <Pagination page={data.page.page} pageSize={15} total={data.page.total} onPage={(p) => url.set({ page: p }, { keepPage: true })} />
              </>
            )}
          </Card>
        </div>
      </div>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        {open && <DialogContent side="right" title={open.type.replace(/_/g, " ")} description={`${open.id}, ${fmtDateTime(open.ts)}`}>
          <dl className="grid grid-cols-2 gap-3 text-sm">{[["Actor", open.actor], ["Address", open.ip], ["Source", open.source], ["Outcome", open.outcome]].map(([k, v]) => <div key={k}><dt className="text-xs text-dim">{k}</dt><dd className="mt-0.5">{v}</dd></div>)}</dl>
          <h3 className="mb-2 mt-5 text-sm font-semibold">Raw record</h3>
          <pre className="scroll-thin overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-line bg-bg p-3 font-mono text-[11px] text-muted">{JSON.stringify(open.raw, null, 2)}</pre>
        </DialogContent>}
      </Dialog>
    </>
  );
}
