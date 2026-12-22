"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Lock, Stethoscope, FileText } from "lucide-react";
import { Drawer, DrawerSection } from "@/components/shared/Drawer";
import { AgentStatusDot, Button, KeyValue, Meter, SimTag } from "@/components/shared/ui";
import { useAegisStore } from "@/stores/aegis-store";
import { AGENT_NAMES } from "@/lib/utils/meta";
import { fmtNumber, fmtTime, relative } from "@/lib/utils/format";

export function AgentDrawer() {
  const id = useAegisStore((s) => s.selection.agent);
  const close = useAegisStore((s) => s.closeDetail);
  const agent = useAegisStore((s) => s.agents.find((a) => a.id === id) ?? null);
  const clock = useAegisStore((s) => s.clock);
  const demoAction = useAegisStore((s) => s.agentDemoAction);
  const [note, setNote] = useState<string | null>(null);

  const run = (label: string) => {
    if (!agent) return;
    demoAction(agent.id, label);
    setNote(`${label} completed (demo operation). Recorded in the audit log.`);
  };

  return (
    <Drawer
      open={!!agent}
      onClose={() => {
        setNote(null);
        close("agent");
      }}
      title={agent?.name ?? ""}
      subtitle={agent ? `${agent.role} · last activity ${relative(agent.lastActivity, clock)}` : undefined}
      badge={agent && (<><AgentStatusDot status={agent.status} /><SimTag /></>)}
      footer={
        agent && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => run("Run diagnostics")}><Stethoscope className="size-3.5" /> Run diagnostics</Button>
              <Button size="sm" onClick={() => run("Request status report")}><FileText className="size-3.5" /> Request status report</Button>
            </div>
            <p className="text-[11px] text-dim" role="status">{note ?? "Agent actions are demo operations and never touch real systems."}</p>
          </div>
        )
      }
    >
      {agent && (
        <>
          <DrawerSection title="About">
            <p className="text-[13px] leading-relaxed text-muted">{agent.description}</p>
          </DrawerSection>

          <DrawerSection title="Current state">
            <p className="mb-4 rounded-md border border-line bg-base/50 p-3 text-[13px] text-fg">{agent.currentTask}</p>
            <dl className="grid grid-cols-3 gap-4">
              <KeyValue label="Confidence">{agent.confidence === null ? "n/a" : `${agent.confidence}%`}</KeyValue>
              <KeyValue label="Events processed">{fmtNumber(agent.processedEvents)}</KeyValue>
              <KeyValue label="Workload">{agent.workload}%</KeyValue>
            </dl>
            <div className="mt-3"><Meter value={agent.workload} label="Workload" /></div>
          </DrawerSection>

          <DrawerSection title="Assigned permissions">
            <ul className="space-y-1.5">
              {agent.permissions.map((p) => (
                <li key={p} className="flex items-center gap-2 text-[13px] text-muted">
                  <Lock className="size-3 shrink-0 text-dim" aria-hidden /> {p}
                </li>
              ))}
            </ul>
          </DrawerSection>

          <DrawerSection title="Task history">
            <ol className="space-y-2.5 border-l border-line pl-4">
              {agent.history.map((h, i) => (
                <li key={`${h.time}-${i}`} className="relative text-[13px]">
                  <span className="absolute -left-[21px] top-1.5 size-2 rounded-full border border-line bg-raised" />
                  <div className="text-fg">{h.task}</div>
                  <div className="font-mono text-[11px] text-dim">{fmtTime(h.time)} UTC</div>
                </li>
              ))}
            </ol>
          </DrawerSection>

          <DrawerSection title="Communication with other agents">
            <ul className="space-y-2">
              {agent.comms.map((c, i) => (
                <li key={`${c.time}-${i}`} className="rounded-md border border-line bg-base/50 p-3">
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] text-dim">
                    {c.direction === "sent" ? <ArrowUpRight className="size-3 text-accent" /> : <ArrowDownLeft className="size-3 text-violet" />}
                    {c.direction === "sent" ? "To" : "From"} <span className="font-medium text-muted">{AGENT_NAMES[c.with]}</span>
                    <span className="ml-auto font-mono">{fmtTime(c.time)}</span>
                  </div>
                  <p className="text-[13px] text-fg">{c.message}</p>
                </li>
              ))}
            </ul>
          </DrawerSection>
        </>
      )}
    </Drawer>
  );
}
