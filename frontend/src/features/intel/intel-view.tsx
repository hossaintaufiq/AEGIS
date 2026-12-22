"use client";

import Link from "next/link";
import { Info } from "lucide-react";
import { useService } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { intelService } from "@/services/workspace";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/primitives";
import { DataTable, EmptyState, ErrorPanel, Meter, PageHeader, TableSkeleton } from "@/components/shared/common";
import { fmtDate } from "@/lib/format";

export function IntelView({ slug }: { slug: string }) {
  const ctx = useTenantCtx()!;
  const { data, error, reload } = useService(() => intelService.list(ctx), [ctx.tenantId]);
  return (
    <>
      <PageHeader title="Threat intelligence" description="Indicators from simulated feeds, matched against your events. Source quality is shown because a match is a clue, not proof." />
      <div role="note" className="mb-4 flex items-start gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted"><Info className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />Every indicator on this page is fictional demo data from invented feeds. Quality scores are not a guarantee, and AEGIS never acts on intelligence alone.</div>
      <Card>
        <CardHeader title="Indicators matched to your environment" />
        {error && !data ? <div className="p-4"><ErrorPanel error={error} onRetry={reload} /></div> : !data ? <TableSkeleton /> : data.length === 0 ? <div className="p-4"><EmptyState title="No indicators yet" body="Indicators appear once events are flowing." /></div> : (
          <DataTable caption="Threat indicators" rows={data} rowKey={(r) => r.id} columns={[
            { key: "value", header: "Indicator", cell: (r) => <div className="min-w-0"><p className="max-w-xs truncate font-mono text-xs">{r.value}</p><p className="text-xs capitalize text-dim">{r.type}</p></div> },
            { key: "source", header: "Source", cell: (r) => <span className="text-muted">{r.source}</span> },
            { key: "quality", header: "Source quality", className: "w-44", cell: (r) => <div className="flex items-center gap-2"><Meter label={`Quality ${r.quality}`} value={r.quality} tone={r.quality >= 75 ? "ok" : r.quality >= 55 ? "warn" : "crit"} /><span className="tabular text-xs">{r.quality}</span></div> },
            { key: "rel", header: "Relevance", cell: (r) => <Badge tone={r.relevance === "high" ? "high" : r.relevance === "medium" ? "warn" : "neutral"}>{r.relevance}</Badge> },
            { key: "seen", header: "First seen", className: "text-muted", cell: (r) => fmtDate(r.firstSeen) },
            { key: "m", header: "Matched incidents", cell: (r) => r.matches.length ? <span className="flex flex-wrap gap-1">{r.matches.map((m) => <Link key={m} href={`/t/${slug}/incidents/${m}`} className="font-mono text-xs text-accent hover:underline">{m}</Link>)}</span> : <span className="text-dim">None</span> },
          ]} />
        )}
      </Card>
    </>
  );
}
