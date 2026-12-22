"use client";

import { useState } from "react";
import { Download, Search, X } from "lucide-react";
import { can } from "@/domain/permissions";
import type { AuditEntry } from "@/domain/schemas";
import { useAction, useService } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { useUrlState } from "@/hooks/use-url-state";
import { auditService } from "@/services/workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, Input, Select } from "@/components/ui/primitives";
import { DataTable, EmptyState, ErrorPanel, PageHeader, Pagination, TableSkeleton } from "@/components/shared/common";
import { fmtDateTime } from "@/lib/format";
import { downloadText } from "@/lib/utils";

const OUT = { success: "ok", denied: "crit", failed: "high", pending: "warn" } as const;

export function AuditView() {
  const ctx = useTenantCtx()!;
  const url = useUrlState();
  const q = url.get("q"), actor = url.get("actor"), outcome = url.get("outcome"), page = url.getNum("page", 0);
  const [draft, setDraft] = useState(q);
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const { run } = useAction();
  const f = { q, actorType: (actor || undefined) as AuditEntry["actorType"] | undefined, outcome: (outcome || undefined) as AuditEntry["outcome"] | undefined };
  const { data, error, reload } = useService(() => auditService.list(ctx, { ...f, page, pageSize: 15 }), [ctx.tenantId, q, actor, outcome, page]);
  const filtered = !!(q || actor || outcome);
  return (
    <>
      <PageHeader title="Audit log" description="Every action by a person, an agent or the system. Entries cannot be edited or deleted." actions={can(ctx.role, "report.export") ? <Button variant="outline" onClick={async () => { const r = await run(() => auditService.exportCsv(ctx, f), "Audit log exported."); if (r.ok) downloadText("audit-log.csv", r.value, "text/csv"); }}><Download className="size-4" aria-hidden />Export CSV</Button> : undefined} />
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <form className="relative min-w-52 flex-1" role="search" onSubmit={(e) => { e.preventDefault(); url.set({ q: draft }); }}><Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-dim" aria-hidden /><Input aria-label="Search audit log" className="pl-8" placeholder="Search by who, what or target" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => draft !== q && url.set({ q: draft })} /></form>
          <Select aria-label="Filter by actor type" className="w-36" value={actor} onChange={(e) => url.set({ actor: e.target.value })}><option value="">Anyone</option><option value="human">People</option><option value="agent">Agents</option><option value="system">System</option></Select>
          <Select aria-label="Filter by outcome" className="w-36" value={outcome} onChange={(e) => url.set({ outcome: e.target.value })}><option value="">Any outcome</option><option value="success">Success</option><option value="denied">Denied</option><option value="failed">Failed</option><option value="pending">Pending</option></Select>
          {filtered && <Button variant="ghost" size="sm" onClick={() => { setDraft(""); url.set({ q: null, actor: null, outcome: null }); }}><X className="size-3.5" aria-hidden />Clear</Button>}
        </div>
        {error && !data ? <div className="p-4"><ErrorPanel error={error} onRetry={reload} /></div> : !data ? <TableSkeleton /> : data.rows.length === 0 ? <div className="p-4"><EmptyState title="No entries match" /></div> : (<>
          <DataTable caption="Audit log" rows={data.rows} rowKey={(r) => r.id} onRowClick={setOpen} columns={[
            { key: "ts", header: "Time", className: "tabular whitespace-nowrap text-muted", cell: (r) => fmtDateTime(r.ts) },
            { key: "actor", header: "Who", cell: (r) => <div><p className="font-medium">{r.actor}</p><p className="text-xs capitalize text-dim">{r.actorType}</p></div> },
            { key: "action", header: "What", cell: (r) => <button className="text-left hover:underline" onClick={() => setOpen(r)}>{r.action}</button> },
            { key: "target", header: "Target", cell: (r) => <span className="font-mono text-xs text-muted">{r.target}</span> },
            { key: "out", header: "Outcome", cell: (r) => <Badge tone={OUT[r.outcome]}>{r.outcome}</Badge> },
          ]} />
          <Pagination page={data.page} pageSize={15} total={data.total} onPage={(p) => url.set({ page: p }, { keepPage: true })} /></>)}
      </Card>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        {open && <DialogContent side="right" title={open.action} description={`${open.id}, ${fmtDateTime(open.ts)}`}>
          <dl className="space-y-3 text-sm">{[["Who", `${open.actor} (${open.actorType})`], ["Target", open.target], ["Outcome", open.outcome], ["Approval", open.approvalId ?? "None"], ["Detail", open.detail || "None"]].map(([k, v]) => <div key={k}><dt className="text-xs text-dim">{k}</dt><dd className="mt-0.5 break-words">{v}</dd></div>)}</dl>
        </DialogContent>}
      </Dialog>
    </>
  );
}
