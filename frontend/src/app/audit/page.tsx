"use client";

import { useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button, EmptyState, KeyValue, Panel, SimTag } from "@/components/shared/ui";
import { Pagination, SearchInput, Select, Th } from "@/components/shared/table-controls";
import { Drawer, DrawerSection } from "@/components/shared/Drawer";
import { useAegisStore } from "@/stores/aegis-store";
import { cn, fmtDateTime } from "@/lib/utils/format";
import type { AuditCategory, AuditEvent } from "@/types";

const PAGE_SIZE = 12;
const CATEGORY_LABEL: Record<AuditCategory, string> = {
  "agent-activity": "Agent activity",
  "user-action": "User action",
  "security-event": "Security event",
  "config-change": "Configuration change",
  approval: "Approval decision",
  response: "Response action",
};
const OUTCOME_STYLE: Record<AuditEvent["outcome"], string> = {
  success: "text-ok",
  pending: "text-warn",
  denied: "text-crit",
  simulated: "text-violet",
};

export default function AuditPage() {
  const audit = useAegisStore((s) => s.audit);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<AuditCategory | "all">("all");
  const [order, setOrder] = useState<"desc" | "asc">("desc");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = audit.filter((a) => (category === "all" || a.category === category) && (!q || `${a.actor} ${a.action} ${a.target} ${a.details}`.toLowerCase().includes(q)));
    return order === "desc" ? list : [...list].reverse();
  }, [audit, query, category, order]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const visible = rows.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const entry = audit.find((a) => a.id === selected) ?? null;

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <PageHeader title="Activity & Audit Logs" subtitle="Every agent activity, user action, approval and response is recorded for transparency." />
      <Panel bodyClassName="p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          <SearchInput label="Search audit log" value={query} onChange={(v) => { setQuery(v); setPage(0); }} placeholder="Search actor, action or target" className="min-w-52 flex-1" />
          <Select label="Filter by category" value={category} onChange={(v) => { setCategory(v); setPage(0); }} options={[{ value: "all", label: "All categories" }, ...(Object.keys(CATEGORY_LABEL) as AuditCategory[]).map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))]} />
          <Select label="Sort order" value={order} onChange={setOrder} options={[{ value: "desc", label: "Newest first" }, { value: "asc", label: "Oldest first" }]} />
        </div>
        {visible.length === 0 ? (
          <EmptyState title="No audit entries match" action={<Button size="sm" onClick={() => { setQuery(""); setCategory("all"); }}>Clear filters</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-[13px]">
              <thead className="border-b border-line">
                <tr><Th>Time (UTC)</Th><Th>Actor</Th><Th>Category</Th><Th>Action</Th><Th>Target</Th><Th>Outcome</Th></tr>
              </thead>
              <tbody>
                {visible.map((a) => (
                  <tr key={a.id} tabIndex={0} onClick={() => setSelected(a.id)} onKeyDown={(e) => e.key === "Enter" && setSelected(a.id)} className="cursor-pointer border-b border-line/60 last:border-0 hover:bg-raised/60">
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-muted">{fmtDateTime(a.timestamp)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-fg">{a.actor}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-muted">{CATEGORY_LABEL[a.category]}</td>
                    <td className="max-w-sm truncate px-3 py-2.5 text-fg">{a.action}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-muted">{a.target}</td>
                    <td className={cn("whitespace-nowrap px-3 py-2.5 text-xs font-medium capitalize", OUTCOME_STYLE[a.outcome])}>{a.outcome}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={safePage} pageSize={PAGE_SIZE} total={rows.length} onPage={setPage} />
      </Panel>

      <Drawer open={!!entry} onClose={() => setSelected(null)} title={entry?.action ?? ""} subtitle={entry?.id} badge={entry && <SimTag />}>
        {entry && (
          <>
            <DrawerSection title="Record">
              <dl className="grid grid-cols-2 gap-4">
                <KeyValue label="Timestamp">{fmtDateTime(entry.timestamp)}</KeyValue>
                <KeyValue label="Category">{CATEGORY_LABEL[entry.category]}</KeyValue>
                <KeyValue label="Actor">{entry.actor} <span className="text-dim">({entry.actorType})</span></KeyValue>
                <KeyValue label="Target"><span className="font-mono text-xs">{entry.target}</span></KeyValue>
                <KeyValue label="Outcome"><span className={cn("capitalize", OUTCOME_STYLE[entry.outcome])}>{entry.outcome}</span></KeyValue>
              </dl>
            </DrawerSection>
            <DrawerSection title="Details"><p className="text-[13px] leading-relaxed text-muted">{entry.details}</p></DrawerSection>
          </>
        )}
      </Drawer>
    </div>
  );
}
