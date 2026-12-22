"use client";

import type { Agent } from "@/types";
import { AgentStatusDot, Meter } from "@/components/shared/ui";
import { AGENT_ICONS } from "./agent-icons";
import { AGENT_STATUS_META } from "@/lib/utils/meta";
import { fmtNumber, relative } from "@/lib/utils/format";

export function AgentCard({ agent, clock, onSelect }: { agent: Agent; clock: string; onSelect: () => void }) {
  const Icon = AGENT_ICONS[agent.id];
  const color = AGENT_STATUS_META[agent.status].hex;
  return (
    <button
      type="button"
      onClick={onSelect}
      className="group flex flex-col rounded-lg border border-line bg-panel/90 p-4 text-left transition-colors hover:border-accent/40"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-md border border-line bg-raised" style={{ color }}>
            <Icon className="size-4" aria-hidden />
          </span>
          <div className="leading-tight">
            <div className="text-[13px] font-semibold text-fg">{agent.name}</div>
            <div className="text-[11px] text-dim">{agent.role}</div>
          </div>
        </div>
        <AgentStatusDot status={agent.status} />
      </div>
      <p className="mt-3 line-clamp-2 min-h-8 text-xs text-muted">{agent.currentTask}</p>
      <div className="mt-3 space-y-2.5">
        <div>
          <div className="mb-1 flex justify-between text-[11px] text-dim">
            <span>Workload</span>
            <span className="tabular">{agent.workload}%</span>
          </div>
          <Meter value={agent.workload} color={color} label={`${agent.name} workload`} />
        </div>
        <div className="flex items-center justify-between text-[11px] text-dim">
          <span>
            Confidence <span className="tabular text-fg">{agent.confidence === null ? "n/a" : `${agent.confidence}%`}</span>
          </span>
          <span>
            <span className="tabular text-fg">{fmtNumber(agent.processedEvents)}</span> events
          </span>
        </div>
        <div className="border-t border-line pt-2 text-[11px] text-dim">Last activity {relative(agent.lastActivity, clock)}</div>
      </div>
    </button>
  );
}
