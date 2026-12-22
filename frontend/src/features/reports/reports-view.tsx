"use client";

import Link from "next/link";
import { Download, FileText, Printer } from "lucide-react";
import { can } from "@/domain/permissions";
import { useAction, useService } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { reportService } from "@/services/workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/primitives";
import { EmptyState, ErrorPanel, PageHeader, TableSkeleton } from "@/components/shared/common";
import { fmtDate } from "@/lib/format";
import { downloadText } from "@/lib/utils";

export function ReportsView({ slug }: { slug: string }) {
  const ctx = useTenantCtx()!;
  const { data, error, reload } = useService(() => reportService.list(ctx), [ctx.tenantId]);
  return (
    <>
      <PageHeader title="Reports" description="Executive summaries, incident reports and compliance evidence. Every figure comes from the same records as the rest of the product." />
      <Card>
        {error && !data ? <div className="p-4"><ErrorPanel error={error} onRetry={reload} /></div> : !data ? <TableSkeleton rows={4} /> : data.length === 0 ? <div className="p-4"><EmptyState icon={FileText} title="No reports yet" body="Reports are generated as incidents finish and on a weekly schedule." /></div> : (
          <ul className="divide-y divide-line">{data.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm"><FileText className="size-4 text-dim" aria-hidden /><div className="min-w-0 flex-1"><Link href={`/t/${slug}/reports/${r.id}`} className="font-medium hover:underline">{r.title}</Link><p className="text-xs text-dim">{fmtDate(r.createdAt)}</p></div><Badge tone={r.kind === "compliance" ? "info" : r.kind === "incident" ? "warn" : "accent"}>{r.kind}</Badge></li>
          ))}</ul>)}
      </Card>
    </>
  );
}

export function ReportDetailView({ slug, id }: { slug: string; id: string }) {
  const ctx = useTenantCtx()!;
  const { data, error, reload } = useService(() => reportService.get(ctx, id), [ctx.tenantId, id]);
  const { run } = useAction();
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <TableSkeleton rows={5} />;
  const canExport = can(ctx.role, "report.export");
  return (
    <>
      <PageHeader back={{ href: `/t/${slug}/reports`, label: "All reports" }} title={data.title} description={`Generated ${fmtDate(data.createdAt)}. Demo environment: simulated data.`}
        actions={canExport ? <><Button variant="outline" onClick={() => window.print()}><Printer className="size-4" aria-hidden />Print</Button><Button variant="outline" onClick={async () => { const r = await run(() => reportService.exportCsv(ctx, id), "CSV downloaded."); if (r.ok) downloadText(`${data.id}.csv`, r.value, "text/csv"); }}><Download className="size-4" aria-hidden />Export CSV</Button></> : undefined} />
      <div className="space-y-4">{data.sections.map((s) => (
        <Card key={s.heading}><CardHeader title={s.heading} /><dl className="divide-y divide-line">{s.rows.map(([k, v]) => <div key={k} className="grid gap-1 px-4 py-2.5 text-sm sm:grid-cols-[220px_1fr]"><dt className="text-muted">{k}</dt><dd className="tabular">{v}</dd></div>)}</dl></Card>
      ))}</div>
    </>
  );
}
