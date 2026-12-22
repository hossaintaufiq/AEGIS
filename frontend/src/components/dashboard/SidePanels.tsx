"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import { useAegisStore } from "@/stores/aegis-store";
import { AgentStatusDot, IncidentStatusBadge, Panel, SeverityBadge, EmptyState } from "@/components/shared/ui";
import { SEVERITY_META } from "@/lib/utils/meta";
import { relative } from "@/lib/utils/format";

export function AgentCoordinationPanel() {
  const router = useRouter();
  const agents = useAegisStore((s) => s.agents);
  const openDetail = useAegisStore((s) => s.openDetail);
  return (
    <Panel
      title="Agent Coordination"
      subtitle="Eight specialist agents, one operating picture"
      actions={<Link href="/agents" className="flex items-center gap-1 text-xs text-accent hover:underline">Network <ArrowRight className="size-3" /></Link>}
      bodyClassName="p-1.5"
    >
      <ul>
        {agents.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              onClick={() => {
                openDetail("agent", a.id);
                router.push("/agents");
              }}
              className="flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-raised"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[13px] font-medium text-fg">{a.name}</span>
                  <AgentStatusDot status={a.status} />
                </div>
                <p className="mt-0.5 truncate text-xs text-dim">{a.currentTask}</p>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function PriorityIncidentsPanel() {
  const router = useRouter();
  const incidents = useAegisStore((s) => s.incidents);
  const clock = useAegisStore((s) => s.clock);
  const openDetail = useAegisStore((s) => s.openDetail);
  const open = incidents
    .filter((i) => i.status !== "resolved")
    .sort((a, b) => SEVERITY_META[b.severity].rank - SEVERITY_META[a.severity].rank || b.detectedAt.localeCompare(a.detectedAt))
    .slice(0, 4);

  return (
    <Panel
      title="Priority Incidents"
      actions={<Link href="/incidents" className="flex items-center gap-1 text-xs text-accent hover:underline">All incidents <ArrowRight className="size-3" /></Link>}
      bodyClassName="p-1.5"
    >
      {open.length === 0 ? (
        <EmptyState title="No open incidents" hint="Everything detected has been resolved." />
      ) : (
        <ul>
          {open.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                onClick={() => {
                  openDetail("incident", i.id);
                  router.push("/incidents");
                }}
                className="w-full rounded-md px-2.5 py-2 text-left transition-colors hover:bg-raised"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-dim">{i.id}</span>
                  <SeverityBadge severity={i.severity} />
                </div>
                <p className="mt-1 line-clamp-2 text-[13px] text-fg">{i.title}</p>
                <div className="mt-1.5 flex items-center justify-between">
                  <IncidentStatusBadge status={i.status} />
                  <span className="text-[11px] text-dim">{relative(i.detectedAt, clock)}</span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function SimulationCta() {
  return (
    <Link
      href="/simulation"
      className="group flex flex-1 items-center justify-between gap-4 rounded-lg border border-accent/25 bg-gradient-to-r from-accent/10 via-violet/10 to-transparent p-4 transition-colors hover:border-accent/50"
    >
      <div>
        <div className="text-[13px] font-semibold text-fg">Run a Security Simulation</div>
        <p className="mt-0.5 text-xs text-muted">Watch detection, investigation and approval-gated response unfold across the agent network. Three scripted, replayable scenarios.</p>
      </div>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-base transition-transform group-hover:scale-105">
        <Play className="size-4" />
      </span>
    </Link>
  );
}
