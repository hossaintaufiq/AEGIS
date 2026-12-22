"use client";

import { useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState, IncidentStatusBadge, Panel, SeverityBadge, Button } from "@/components/shared/ui";
import { Pagination, SearchInput, Select, SortHeader, Th, nextSort, type SortState } from "@/components/shared/table-controls";
import { IncidentDrawer } from "@/components/incidents/IncidentDrawer";
import { useAegisStore } from "@/stores/aegis-store";
import { AGENT_NAMES, INCIDENT_STATUS_META, INCIDENT_STATUS_ORDER, SEVERITIES, SEVERITY_META } from "@/lib/utils/meta";
import { fmtDateTime } from "@/lib/utils/format";
import type { IncidentStatus, Severity } from "@/types";

type SortKey = "id" | "severity" | "detectedAt" | "status";
const PAGE_SIZE = 8;

export default function IncidentsPage() {
  const incidents = useAegisStore((s) => s.incidents);
  const openDetail = useAegisStore((s) => s.openDetail);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<IncidentStatus | "all">("all");
  const [severity, setSeverity] = useState<Severity | "all">("all");
  const [sort, setSort] = useState<SortState<SortKey>>({ key: "detectedAt", dir: "desc" });
  const [page, setPage] = useState(0);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = incidents.filter(
      (i) =>
        (status === "all" || i.status === status) &&
        (severity === "all" || i.severity === severity) &&
        (!q || `${i.id} ${i.title} ${i.assetId} ${AGENT_NAMES[i.assignedAgent]}`.toLowerCase().includes(q)),
    );
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sort.key) {
        case "id": return a.id.localeCompare(b.id) * dir;
        case "severity": return (SEVERITY_META[a.severity].rank - SEVERITY_META[b.severity].rank) * dir;
        case "status": return (INCIDENT_STATUS_ORDER.indexOf(a.status) - INCIDENT_STATUS_ORDER.indexOf(b.status)) * dir;
        default: return a.detectedAt.localeCompare(b.detectedAt) * dir;
      }
    });
  }, [incidents, query, status, severity, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const visible = rows.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const onSort = (k: SortKey) => setSort((s) => nextSort(s, k));

  const open = incidents.filter((i) => i.status !== "resolved").length;
  const pending = incidents.filter((i) => i.approval === "pending").length;

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <PageHeader
        title="Incidents"
        subtitle="Investigations coordinated across detection, investigation and response agents."
        meta={
          <>
            <span><span className="tabular font-medium text-fg">{open}</span> open</span>
            <span className={pending ? "text-warn" : undefined}><span className="tabular font-medium">{pending}</span> awaiting approval</span>
          </>
        }
      />

      <Panel bodyClassName="p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          <SearchInput label="Search incidents" value={query} onChange={(v) => { setQuery(v); setPage(0); }} placeholder="Search by ID, title, asset or agent" className="min-w-52 flex-1" />
          <Select label="Filter by status" value={status} onChange={(v) => { setStatus(v); setPage(0); }} options={[{ value: "all", label: "All statuses" }, ...INCIDENT_STATUS_ORDER.map((s) => ({ value: s, label: INCIDENT_STATUS_META[s].label }))]} />
          <Select label="Filter by severity" value={severity} onChange={(v) => { setSeverity(v); setPage(0); }} options={[{ value: "all", label: "All severities" }, ...SEVERITIES.map((s) => ({ value: s, label: SEVERITY_META[s].label }))]} />
        </div>

        {visible.length === 0 ? (
          <EmptyState title="No incidents match" hint="Adjust the filters to see more." action={<Button size="sm" onClick={() => { setQuery(""); setStatus("all"); setSeverity("all"); }}>Clear filters</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-[13px]">
              <thead className="border-b border-line">
                <tr>
                  <SortHeader label="Incident" sortKey="id" sort={sort} onSort={onSort} />
                  <Th>Title</Th>
                  <SortHeader label="Severity" sortKey="severity" sort={sort} onSort={onSort} />
                  <Th>Affected asset</Th>
                  <SortHeader label="Detected" sortKey="detectedAt" sort={sort} onSort={onSort} />
                  <Th>Assigned agent</Th>
                  <SortHeader label="Status" sortKey="status" sort={sort} onSort={onSort} />
                </tr>
              </thead>
              <tbody>
                {visible.map((i) => (
                  <tr
                    key={i.id}
                    tabIndex={0}
                    onClick={() => openDetail("incident", i.id)}
                    onKeyDown={(e) => e.key === "Enter" && openDetail("incident", i.id)}
                    className="cursor-pointer border-b border-line/60 transition-colors last:border-0 hover:bg-raised/60"
                  >
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-muted">{i.id}</td>
                    <td className="max-w-md px-3 py-3">
                      <div className="font-medium text-fg">{i.title}</div>
                      {i.approval === "pending" && <div className="mt-0.5 text-[11px] text-warn">Awaiting approval</div>}
                    </td>
                    <td className="px-3 py-3"><SeverityBadge severity={i.severity} /></td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-muted">{i.assetId}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs text-muted">{fmtDateTime(i.detectedAt)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-muted">{AGENT_NAMES[i.assignedAgent]}</td>
                    <td className="px-3 py-3"><IncidentStatusBadge status={i.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={safePage} pageSize={PAGE_SIZE} total={rows.length} onPage={setPage} />
      </Panel>

      <IncidentDrawer />
    </div>
  );
}
