"use client";

import { useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button, EmptyState, Meter, Panel, SeverityBadge, VulnStatusBadge, KeyValue } from "@/components/shared/ui";
import { Pagination, SearchInput, Select, SortHeader, Th, nextSort, type SortState } from "@/components/shared/table-controls";
import { Drawer, DrawerSection } from "@/components/shared/Drawer";
import { useAegisStore } from "@/stores/aegis-store";
import { SEVERITIES, SEVERITY_META, VULN_STATUS_META } from "@/lib/utils/meta";
import { fmtDate } from "@/lib/utils/format";
import { SimTag } from "@/components/shared/ui";
import type { Severity, VulnStatus } from "@/types";

type SortKey = "riskScore" | "severity" | "detectedAt" | "id";
const PAGE_SIZE = 8;
const STATUSES = Object.keys(VULN_STATUS_META) as VulnStatus[];

function Stat({ label, value, hint, accent }: { label: string; value: string | number; hint?: string; accent?: string }) {
  return (
    <div className="rounded-lg border border-line bg-panel/90 p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className={`tabular mt-2 text-2xl font-semibold ${accent ?? "text-fg"}`}>{value}</div>
      {hint && <div className="mt-1 text-[11px] text-dim">{hint}</div>}
    </div>
  );
}

function VulnDrawer() {
  const id = useAegisStore((s) => s.selection.vulnerability);
  const close = useAegisStore((s) => s.closeDetail);
  const v = useAegisStore((s) => s.vulnerabilities.find((x) => x.id === id) ?? null);
  return (
    <Drawer
      open={!!v}
      onClose={() => close("vulnerability")}
      title={v?.title ?? ""}
      subtitle={v ? `${v.id} · ${v.assetId}` : undefined}
      badge={v && (<><SeverityBadge severity={v.severity} /><VulnStatusBadge status={v.status} /><SimTag>Fictional record</SimTag></>)}
    >
      {v && (
        <>
          <p className="mb-5 rounded-md border border-violet/25 bg-violet/5 p-3 text-xs text-muted">
            This is a fictional demonstration record. The identifier is not a real CVE.
          </p>
          <DrawerSection title="Description"><p className="text-[13px] leading-relaxed text-muted">{v.description}</p></DrawerSection>
          <DrawerSection title="Risk">
            <dl className="grid grid-cols-3 gap-4">
              <KeyValue label="Risk score"><span className="tabular text-lg font-semibold" style={{ color: SEVERITY_META[v.severity].hex }}>{v.riskScore.toFixed(1)}</span><span className="text-dim"> / 10</span></KeyValue>
              <KeyValue label="Detected">{fmtDate(v.detectedAt)}</KeyValue>
              <KeyValue label="Asset"><span className="font-mono text-xs">{v.assetId}</span></KeyValue>
            </dl>
          </DrawerSection>
          <DrawerSection title="Affected components">
            <div className="flex flex-wrap gap-2">{v.components.map((c) => <span key={c} className="rounded border border-line bg-raised px-2 py-1 font-mono text-xs">{c}</span>)}</div>
          </DrawerSection>
          <DrawerSection title="Potential impact"><p className="text-[13px] leading-relaxed text-muted">{v.impact}</p></DrawerSection>
          <DrawerSection title="Recommended remediation"><p className="text-[13px] leading-relaxed text-fg">{v.remediation}</p></DrawerSection>
          <DrawerSection title="Verification status"><p className="text-[13px] text-muted">{v.verification}</p></DrawerSection>
        </>
      )}
    </Drawer>
  );
}

export default function VulnerabilitiesPage() {
  const vulns = useAegisStore((s) => s.vulnerabilities);
  const openDetail = useAegisStore((s) => s.openDetail);
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState<Severity | "all">("all");
  const [status, setStatus] = useState<VulnStatus | "all">("all");
  const [sort, setSort] = useState<SortState<SortKey>>({ key: "riskScore", dir: "desc" });
  const [page, setPage] = useState(0);

  const unresolved = vulns.filter((v) => v.status !== "verified");
  const progress = Math.round((vulns.filter((v) => v.status === "verified").length / vulns.length) * 100);
  const affected = new Set(unresolved.map((v) => v.assetId)).size;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = vulns.filter(
      (v) => (severity === "all" || v.severity === severity) && (status === "all" || v.status === status) && (!q || `${v.id} ${v.title} ${v.assetId}`.toLowerCase().includes(q)),
    );
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sort.key) {
        case "id": return a.id.localeCompare(b.id) * dir;
        case "severity": return (SEVERITY_META[a.severity].rank - SEVERITY_META[b.severity].rank) * dir;
        case "detectedAt": return a.detectedAt.localeCompare(b.detectedAt) * dir;
        default: return (a.riskScore - b.riskScore) * dir;
      }
    });
  }, [vulns, query, severity, status, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const visible = rows.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const onSort = (k: SortKey) => setSort((s) => nextSort(s, k));

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <PageHeader title="Vulnerability Center" subtitle="Prioritized weaknesses across the demo infrastructure. All records are fictional and are not real CVEs." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Identified" value={vulns.length} hint="total records" />
        <Stat label="Critical" value={unresolved.filter((v) => v.severity === "critical").length} accent="text-crit" hint="not yet fixed" />
        <Stat label="High risk" value={unresolved.filter((v) => v.severity === "high").length} accent="text-high" hint="not yet fixed" />
        <Stat label="Assets affected" value={`${affected}/6`} hint="with open weaknesses" />
        <div className="col-span-2 rounded-lg border border-line bg-panel/90 p-4 lg:col-span-1">
          <div className="text-xs text-muted">Remediation progress</div>
          <div className="tabular mt-2 text-2xl font-semibold text-ok">{progress}%</div>
          <div className="mt-2"><Meter value={progress} color="#21C98B" label="Remediation progress" /></div>
        </div>
      </div>

      <Panel bodyClassName="p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          <SearchInput label="Search vulnerabilities" value={query} onChange={(v) => { setQuery(v); setPage(0); }} placeholder="Search by reference, title or asset" className="min-w-52 flex-1" />
          <Select label="Filter by severity" value={severity} onChange={(v) => { setSeverity(v); setPage(0); }} options={[{ value: "all", label: "All severities" }, ...SEVERITIES.filter((s) => s !== "info").map((s) => ({ value: s, label: SEVERITY_META[s].label }))]} />
          <Select label="Filter by status" value={status} onChange={(v) => { setStatus(v); setPage(0); }} options={[{ value: "all", label: "All statuses" }, ...STATUSES.map((s) => ({ value: s, label: VULN_STATUS_META[s].label }))]} />
        </div>
        {visible.length === 0 ? (
          <EmptyState title="No vulnerabilities match" hint="Adjust the filters to see more." action={<Button size="sm" onClick={() => { setQuery(""); setSeverity("all"); setStatus("all"); }}>Clear filters</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-[13px]">
              <thead className="border-b border-line">
                <tr>
                  <SortHeader label="Reference" sortKey="id" sort={sort} onSort={onSort} />
                  <Th>Title</Th>
                  <Th>Asset</Th>
                  <SortHeader label="Severity" sortKey="severity" sort={sort} onSort={onSort} />
                  <SortHeader label="Risk" sortKey="riskScore" sort={sort} onSort={onSort} />
                  <SortHeader label="Detected" sortKey="detectedAt" sort={sort} onSort={onSort} />
                  <Th>Remediation</Th>
                </tr>
              </thead>
              <tbody>
                {visible.map((v) => (
                  <tr key={v.id} tabIndex={0} onClick={() => openDetail("vulnerability", v.id)} onKeyDown={(e) => e.key === "Enter" && openDetail("vulnerability", v.id)} className="cursor-pointer border-b border-line/60 transition-colors last:border-0 hover:bg-raised/60">
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] text-muted">{v.id}</td>
                    <td className="max-w-sm px-3 py-3 font-medium text-fg">{v.title}</td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-muted">{v.assetId}</td>
                    <td className="px-3 py-3"><SeverityBadge severity={v.severity} /></td>
                    <td className="tabular px-3 py-3 font-semibold" style={{ color: SEVERITY_META[v.severity].hex }}>{v.riskScore.toFixed(1)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs text-muted">{fmtDate(v.detectedAt)}</td>
                    <td className="px-3 py-3"><VulnStatusBadge status={v.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={safePage} pageSize={PAGE_SIZE} total={rows.length} onPage={setPage} />
      </Panel>
      <VulnDrawer />
    </div>
  );
}
