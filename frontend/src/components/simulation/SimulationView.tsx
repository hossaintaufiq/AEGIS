"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Brain, Check, FileSearch, FlaskConical, Play, RotateCcw, ShieldAlert, X } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button, Meter, Panel, SeverityBadge, SimTag } from "@/components/shared/ui";
import { AgentNetworkGraph } from "@/components/agents/AgentNetworkGraph";
import { AgentDrawer } from "@/components/agents/AgentDrawer";
import { SCENARIOS, getScenario } from "@/lib/simulation/scenarios";
import { useAegisStore } from "@/stores/aegis-store";
import { AGENT_NAMES } from "@/lib/utils/meta";
import { cn, fmtTime } from "@/lib/utils/format";
import type { SimulationScenario } from "@/types";

function ScenarioPicker() {
  const select = useAegisStore((s) => s.selectScenario);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {SCENARIOS.map((sc) => (
        <button key={sc.id} type="button" onClick={() => select(sc.id)} className="group flex flex-col rounded-lg border border-line bg-panel/90 p-5 text-left transition-colors hover:border-accent/50">
          <div className="flex items-center justify-between">
            <span className="flex size-8 items-center justify-center rounded-md border border-accent/30 bg-accent/10 text-sm font-semibold text-accent">{sc.code}</span>
            <SeverityBadge severity={sc.incident.severity} />
          </div>
          <h3 className="mt-4 text-[15px] font-semibold text-fg">{sc.title}</h3>
          <p className="mt-1 text-[13px] text-muted">{sc.tagline}</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {sc.agentsInvolved.map((a) => (<span key={a} className="rounded border border-line bg-raised px-1.5 py-0.5 text-[11px] text-muted">{AGENT_NAMES[a]}</span>))}
          </div>
          <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-accent">Open scenario <Play className="size-3 transition-transform group-hover:translate-x-0.5" /></span>
        </button>
      ))}
    </div>
  );
}

function Intro({ sc }: { sc: SimulationScenario }) {
  const start = useAegisStore((s) => s.startScenario);
  const exit = useAegisStore((s) => s.exitScenario);
  return (
    <Panel className="mx-auto max-w-3xl">
      <div className="flex items-center gap-2"><span className="flex size-8 items-center justify-center rounded-md border border-accent/30 bg-accent/10 text-sm font-semibold text-accent">{sc.code}</span><h2 className="text-lg font-semibold">{sc.title}</h2><SimTag>Simulation</SimTag></div>
      <p className="mt-4 text-[13px] leading-relaxed text-muted">{sc.intro}</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-dim">Agents that will activate</h3>
          <div className="flex flex-wrap gap-1.5">{sc.agentsInvolved.map((a) => (<span key={a} className="rounded border border-line bg-raised px-2 py-1 text-xs">{AGENT_NAMES[a]}</span>))}</div>
        </div>
        <div>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-dim">What you will see</h3>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted marker:text-dim">
            <li>A reproducible sequence of events and agent hand-offs</li>
            <li>Command&apos;s reasoning summary</li>
            <li>An approval gate before any sensitive action</li>
            <li>An outcome and final report</li>
          </ul>
        </div>
      </div>
      <p className="mt-5 rounded-md border border-violet/25 bg-violet/5 p-3 text-xs text-muted">No real systems are touched. The scenario is scripted and deterministic, so every replay is identical.</p>
      <div className="mt-5 flex gap-2">
        <Button variant="primary" onClick={start}><Play className="size-3.5" /> Start simulation</Button>
        <Button onClick={exit}><ArrowLeft className="size-3.5" /> All scenarios</Button>
      </div>
    </Panel>
  );
}

function GateCard() {
  const gate = useAegisStore((s) => s.scenario.gate);
  const decide = useAegisStore((s) => s.decideScenario);
  if (!gate) return null;
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-lg border border-warn/40 bg-warn/5 p-4">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-warn"><ShieldAlert className="size-4" /> Approval required: {gate.title}</div>
      <p className="mt-2 text-[13px] text-fg">{gate.action}</p>
      <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
        <div><dt className="text-dim">Risk</dt><dd className="mt-0.5 text-muted">{gate.risk}</dd></div>
        <div><dt className="text-dim">Blast radius</dt><dd className="mt-0.5 text-muted">{gate.blastRadius}</dd></div>
        <div><dt className="text-dim">Rollback</dt><dd className="mt-0.5 text-muted">{gate.rollback}</dd></div>
      </dl>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="success" onClick={() => decide("approved")}><Check className="size-3.5" /> Approve (simulated)</Button>
        <Button variant="danger" onClick={() => decide("rejected")}><X className="size-3.5" /> Reject</Button>
        <span className="text-[11px] text-dim">Guardian will not act without your decision.</span>
      </div>
    </motion.div>
  );
}

function Report() {
  const run = useAegisStore((s) => s.scenario);
  const start = useAegisStore((s) => s.startScenario);
  const exit = useAegisStore((s) => s.exitScenario);
  if (!run.report) return null;
  const approved = run.decision === "approved";
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn("rounded-lg border p-4", approved ? "border-ok/30 bg-ok/5" : "border-line bg-panel")}>
      <div className="flex items-center gap-2"><h3 className="text-[13px] font-semibold text-fg">Final report</h3><SimTag>Simulated outcome</SimTag></div>
      <p className={cn("mt-2 text-[13px] font-medium", approved ? "text-ok" : "text-fg")}>{run.report.headline}</p>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {run.report.metrics.map((m) => (<div key={m.label} className="rounded-md border border-line bg-base/50 p-2.5"><dt className="text-[11px] text-dim">{m.label}</dt><dd className="tabular mt-0.5 text-sm font-semibold text-fg">{m.value}</dd></div>))}
      </dl>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div><h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-dim">Actions</h4><ul className="list-disc space-y-1 pl-4 text-xs text-muted marker:text-dim">{run.report.actions.map((a) => <li key={a}>{a}</li>)}</ul></div>
        <div><h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-dim">Recommendations</h4><ul className="list-disc space-y-1 pl-4 text-xs text-muted marker:text-dim">{run.report.recommendations.map((a) => <li key={a}>{a}</li>)}</ul></div>
      </div>
      <div className="mt-4 flex gap-2">
        <Button variant="primary" onClick={start}><RotateCcw className="size-3.5" /> Replay scenario</Button>
        <Button onClick={exit}>Choose another</Button>
      </div>
    </motion.div>
  );
}

function Runner({ sc }: { sc: SimulationScenario }) {
  const run = useAegisStore((s) => s.scenario);
  const agents = useAegisStore((s) => s.agents);
  const openDetail = useAegisStore((s) => s.openDetail);
  const exit = useAegisStore((s) => s.exitScenario);
  const start = useAegisStore((s) => s.startScenario);
  const progress = Math.round((run.stepIndex / sc.steps.length) * 100);
  const running = run.phase === "running";

  return (
    <div className="space-y-4">
      <Panel
        title={<span className="flex items-center gap-2">Scenario {sc.code}: {sc.title} <SimTag>Simulation</SimTag></span>}
        subtitle={run.phase === "running" ? "Running" : run.phase === "awaiting" ? "Waiting for your decision" : "Complete"}
        actions={<><Button size="sm" onClick={start}><RotateCcw className="size-3.5" /> Restart</Button><Button size="sm" onClick={exit}>Exit</Button></>}
      >
        <div className="flex items-center gap-3">
          <div className="flex-1"><Meter value={progress} color="#39B8FF" label="Scenario progress" /></div>
          <span className="tabular text-xs text-muted">Step {Math.min(run.stepIndex, sc.steps.length)} / {sc.steps.length}</span>
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-5">
        <Panel title="Agent network" subtitle="Live agent states during this scenario" className="xl:col-span-3" bodyClassName="p-2">
          <AgentNetworkGraph agents={agents} onSelect={(id) => openDetail("agent", id)} />
        </Panel>

        <div className="space-y-4 xl:col-span-2">
          <Panel title="Investigation timeline" bodyClassName="max-h-[320px] overflow-y-auto">
            {run.log.length === 0 ? (
              <p className="text-[13px] text-muted">Starting scenario...</p>
            ) : (
              <ol className="space-y-3 border-l border-line pl-4">
                <AnimatePresence initial={false}>
                  {run.log.map((l) => (
                    <motion.li key={l.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="relative text-[13px]">
                      <span className="absolute -left-[21px] top-1.5 size-2 rounded-full border border-accent bg-raised" />
                      <div className="flex items-center gap-2 text-[11px] text-dim"><span className="font-mono">{fmtTime(l.time)}</span><span className="font-medium text-muted">{AGENT_NAMES[l.actor]}</span></div>
                      <div className="mt-0.5 text-fg">{l.text}</div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ol>
            )}
            {running && <div className="mt-3 flex items-center gap-2 text-[11px] text-dim"><span className="size-1.5 animate-pulse rounded-full bg-accent" /> Agents working</div>}
          </Panel>
          {run.evidence.length > 0 && (
            <Panel title="Evidence collected" bodyClassName="space-y-2">
              {run.evidence.map((e, i) => (
                <div key={`${e.label}-${i}`} className="flex gap-2.5 text-xs"><FileSearch className="mt-0.5 size-3.5 shrink-0 text-accent" /><div><span className="font-medium text-fg">{e.label}.</span> <span className="text-muted">{e.detail}</span></div></div>
              ))}
            </Panel>
          )}
        </div>
      </div>

      {run.reasoning.length > 0 && (
        <Panel title={<span className="flex items-center gap-2"><Brain className="size-4 text-violet" /> AEGIS Command reasoning summary</span>} subtitle="Scripted explanation for this demo scenario">
          {run.reasoning.map((r, i) => (<p key={i} className="text-[13px] leading-relaxed text-fg">{r}</p>))}
        </Panel>
      )}

      {run.phase === "awaiting" && <GateCard />}
      {run.phase === "done" && <Report />}
    </div>
  );
}

export function SimulationView() {
  const run = useAegisStore((s) => s.scenario);
  const sc = run.id ? getScenario(run.id) : undefined;

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <PageHeader
        title="Security Simulation"
        subtitle="Replayable, scripted scenarios that show AEGIS moving from detection to investigation to controlled defense."
        meta={<span className="flex items-center gap-1.5 text-violet"><FlaskConical className="size-3.5" /> No real systems, scans or defensive actions are involved.</span>}
      />
      {!sc || run.phase === "idle" ? <ScenarioPicker /> : run.phase === "intro" ? <Intro sc={sc} /> : <Runner sc={sc} />}
      <AgentDrawer />
    </div>
  );
}
