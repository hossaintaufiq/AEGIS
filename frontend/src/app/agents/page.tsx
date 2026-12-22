"use client";

import Link from "next/link";
import { Play } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Panel } from "@/components/shared/ui";
import { AgentNetworkGraph } from "@/components/agents/AgentNetworkGraph";
import { AgentCard } from "@/components/agents/AgentCard";
import { AgentDrawer } from "@/components/agents/AgentDrawer";
import { AGENT_STATUS_META } from "@/lib/utils/meta";
import { useAegisStore } from "@/stores/aegis-store";
import type { AgentStatus } from "@/types";

const LEGEND: AgentStatus[] = ["operational", "analyzing", "investigating", "responding", "idle", "degraded"];

export default function AgentsPage() {
  const agents = useAegisStore((s) => s.agents);
  const clock = useAegisStore((s) => s.clock);
  const openDetail = useAegisStore((s) => s.openDetail);

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <PageHeader
        title="AI Agent Network"
        subtitle="Specialized agents coordinated by AEGIS Command. Select any agent for permissions, tasks and communications."
        actions={
          <Link href="/simulation" className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-[13px] font-semibold text-base hover:bg-accent/90">
            <Play className="size-3.5" /> Run Security Simulation
          </Link>
        }
      />

      <Panel
        title="Coordination map"
        subtitle="Solid lines show command delegation. Dashed violet lines show specialist hand-offs."
        actions={
          <ul className="hidden flex-wrap items-center gap-3 text-[11px] text-muted lg:flex" aria-label="Status legend">
            {LEGEND.map((s) => (
              <li key={s} className="flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: AGENT_STATUS_META[s].hex }} />
                {AGENT_STATUS_META[s].label}
              </li>
            ))}
          </ul>
        }
        bodyClassName="p-2"
      >
        <AgentNetworkGraph agents={agents} onSelect={(id) => openDetail("agent", id)} />
      </Panel>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {agents.map((a) => (
          <AgentCard key={a.id} agent={a} clock={clock} onSelect={() => openDetail("agent", a.id)} />
        ))}
      </div>

      <AgentDrawer />
    </div>
  );
}
