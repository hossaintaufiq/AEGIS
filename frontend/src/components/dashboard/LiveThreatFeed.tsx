"use client";

import { useMemo, useState } from "react";
import { Pause, Play, Radio } from "lucide-react";
import { useAegisStore } from "@/stores/aegis-store";
import { Button, EmptyState, Panel, Segmented, SeverityBadge } from "@/components/shared/ui";
import { Pagination, SearchInput, Select, Th } from "@/components/shared/table-controls";
import { EventDrawer } from "./EventDrawer";
import { AGENT_NAMES, EVENT_STATUS_META, SEVERITY_META } from "@/lib/utils/meta";
import { cn, fmtTime } from "@/lib/utils/format";
import type { Severity } from "@/types";

type Filter = "all" | Exclude<Severity, "info">;
type SortKey = "time" | "severity";

const PAGE_SIZE = 9;

export function LiveThreatFeed() {
  const events = useAegisStore((s) => s.events);
  const paused = useAegisStore((s) => s.paused);
  const clock = useAegisStore((s) => s.clock);
  const togglePause = useAegisStore((s) => s.togglePause);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("time");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = events.filter(
      (e) =>
        (filter === "all" || e.severity === filter) &&
        (!q || `${e.category} ${e.assetId} ${e.summary} ${e.id} ${AGENT_NAMES[e.source]}`.toLowerCase().includes(q)),
    );
    if (sort === "severity") {
      return [...list].sort((a, b) => SEVERITY_META[b.severity].rank - SEVERITY_META[a.severity].rank || b.timestamp.localeCompare(a.timestamp));
    }
    return list;
  }, [events, filter, query, sort]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = rows.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const selectedEvent = events.find((e) => e.id === selected) ?? null;
  const nowMs = new Date(clock).getTime();

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          <Radio className={cn("size-3.5", paused ? "text-dim" : "text-ok")} aria-hidden />
          Live Threat Activity
          <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider", paused ? "bg-warn/10 text-warn" : "bg-ok/10 text-ok")}>
            {paused ? "Paused" : "Streaming"}
          </span>
        </span>
      }
      subtitle="Simulated telemetry, deterministic sequence"
      actions={
        <Button size="sm" onClick={togglePause} aria-label={paused ? "Resume simulation" : "Pause simulation"}>
          {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
          {paused ? "Resume" : "Pause"}
        </Button>
      }
      bodyClassName="p-0"
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
        <Segmented
          label="Filter by severity"
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setPage(0);
          }}
          options={[
            { value: "all", label: "All" },
            { value: "critical", label: "Critical" },
            { value: "high", label: "High" },
            { value: "medium", label: "Medium" },
            { value: "low", label: "Low" },
          ]}
        />
        <SearchInput
          label="Search events"
          value={query}
          onChange={(v) => {
            setQuery(v);
            setPage(0);
          }}
          placeholder="Search events"
          className="min-w-40 flex-1"
        />
        <Select
          label="Sort events"
          value={sort}
          onChange={(v) => setSort(v)}
          options={[
            { value: "time", label: "Newest first" },
            { value: "severity", label: "Highest severity" },
          ]}
        />
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="No events match these filters"
          hint="Try a different severity or clear the search."
          action={
            <Button
              size="sm"
              onClick={() => {
                setFilter("all");
                setQuery("");
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-[13px]">
            <thead className="border-b border-line">
              <tr>
                <Th>Time (UTC)</Th>
                <Th>Category</Th>
                <Th>Asset</Th>
                <Th>Severity</Th>
                <Th className="hidden 2xl:table-cell">Source</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {visible.map((e) => {
                const fresh = nowMs - new Date(e.timestamp).getTime() < 2500;
                return (
                  <tr
                    key={e.id}
                    onClick={() => setSelected(e.id)}
                    onKeyDown={(ev) => ev.key === "Enter" && setSelected(e.id)}
                    tabIndex={0}
                    className={cn("cursor-pointer border-b border-line/60 transition-colors last:border-0 hover:bg-raised/60", fresh && "row-in")}
                  >
                    <td className="tabular whitespace-nowrap px-3 py-2.5 font-mono text-xs text-muted">{fmtTime(e.timestamp)}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-fg">{e.category}</div>
                      <div className="max-w-[240px] truncate text-xs text-dim">{e.summary} <span className="2xl:hidden">· {AGENT_NAMES[e.source]}</span></div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-muted">{e.assetId}</td>
                    <td className="px-3 py-2.5"><SeverityBadge severity={e.severity} /></td>
                    <td className="hidden whitespace-nowrap px-3 py-2.5 text-muted 2xl:table-cell">{AGENT_NAMES[e.source]}</td>
                    <td className={cn("whitespace-nowrap px-3 py-2.5 text-xs font-medium", EVENT_STATUS_META[e.status].text)}>{EVENT_STATUS_META[e.status].label}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={safePage} pageSize={PAGE_SIZE} total={rows.length} onPage={setPage} />
      <EventDrawer event={selectedEvent} onClose={() => setSelected(null)} />
    </Panel>
  );
}
