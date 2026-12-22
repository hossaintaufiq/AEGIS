import { AGENTS } from "@/config/agents";
import type { Db } from "@/domain/db";
import { evaluatePolicy } from "@/domain/policy";
import type { AgentKey, Incident } from "@/domain/schemas";
import type { ScenarioId, SimEnding, SimState } from "@/domain/sim";
import { useApp } from "@/stores/app-store";
import { scenarioById, type Branch, type Step, type StepApi } from "./scenarios";

const isSim = (id: string) => id.includes("sim_") || id.startsWith("INC-SIM");
const SIM_TASK = "[sim] ";

/** Removes everything a scenario run created, leaving seeded data untouched. */
export function purgeSim(db: Db, tenantId: string, baseline?: SimState["baseline"]): void {
  const simActions = new Set(db.actions.filter((a) => a.tenantId === tenantId && isSim(a.id)).map((a) => a.id));
  const keep = <T extends { id: string; tenantId: string | null }>(rows: T[]) => rows.filter((r) => !(r.tenantId === tenantId && isSim(r.id)));
  db.events = keep(db.events); db.detections = keep(db.detections); db.evidence = keep(db.evidence); db.hypotheses = keep(db.hypotheses);
  db.agentRuns = keep(db.agentRuns); db.toolCalls = keep(db.toolCalls); db.incidents = keep(db.incidents); db.actions = keep(db.actions);
  db.reports = keep(db.reports); db.notifications = keep(db.notifications);
  db.approvals = db.approvals.filter((a) => !simActions.has(a.actionId));
  db.audit = db.audit.filter((a) => !(a.tenantId === tenantId && (isSim(a.id) || a.target.includes("INC-SIM") || [...simActions].some((x) => a.target.includes(x)))));
  if (baseline) {
    for (const b of baseline.agents) { const a = db.agents.find((x) => x.id === b.id); if (a) Object.assign(a, structuredClone(b)); }
    for (const v of baseline.vulns) { const x = db.vulnerabilities.find((y) => y.id === v.id); if (x) x.status = v.status; }
  }
}

function setAgents(tenantId: string, working: AgentKey | null, task: string, waiting = false): void {
  const { db, clock } = useApp.getState();
  const base = useApp.getState().sim?.baseline.agents ?? [];
  for (const a of db.agents) {
    if (a.tenantId !== tenantId || !a.currentTask.startsWith(SIM_TASK)) continue;
    const b = base.find((x) => x.id === a.id);
    a.status = b?.status ?? "idle"; a.currentTask = b?.currentTask ?? "Idle"; a.lastActiveAt = b?.lastActiveAt ?? a.lastActiveAt;
  }
  const a = working ? db.agents.find((x) => x.tenantId === tenantId && x.key === working) : null;
  if (a) { a.status = waiting ? "waiting" : "working"; a.currentTask = SIM_TASK + task; a.lastActiveAt = clock; }
}

export interface StartInput { scenario: ScenarioId; tenantId: string }

export function startScenario({ scenario, tenantId }: StartInput): void {
  const s = useApp.getState();
  purgeSim(s.db, tenantId, s.sim?.tenantId === tenantId ? s.sim.baseline : undefined);
  const def = scenarioById(scenario);
  const db = s.db;
  const rank = { critical: 0, high: 1, medium: 2, low: 3 } as Record<string, number>;
  const asset = db.assets.filter((a) => a.tenantId === tenantId).sort((a, b) => rank[a.criticality] - rank[b.criticality])[0];
  if (!asset) return;
  const tenant = db.tenants.find((t) => t.id === tenantId)!;
  const identity = scenario === "privilege-escalation" ? `svc-deploy@${tenant.domain}` : `casey.morrow@${tenant.domain}`;
  const attackerIp = "203.0.113.77";
  const id = "INC-SIM-1";
  const now = s.clock;
  const inc: Incident = {
    id, tenantId, title: def.incidentTitle(asset.name), category: def.category, severity: def.severity, status: "new", confidence: 50, uncertainty: "Analysis in progress.",
    ownerId: null, createdAt: now, updatedAt: now, summary: def.summary(identity, asset.name, attackerIp), narrative: [], assetIds: [asset.id], identities: [identity],
    detectionIds: [], relatedIds: [], comments: [], falsePositiveReason: null, escalatedUncertain: false, scenario, ips: [attackerIp],
  };
  db.incidents.unshift(inc);
  db.audit.unshift({ id: "aud_sim_start", tenantId, ts: now, actorType: "system", actor: "Simulation lab", action: "Started simulation", target: id, outcome: "success", approvalId: null, detail: `${def.title}. All activity is simulated.` });
  const baseline = { agents: structuredClone(db.agents.filter((a) => a.tenantId === tenantId)), vulns: db.vulnerabilities.filter((v) => v.tenantId === tenantId).map((v) => ({ id: v.id, status: v.status })) };
  s.setSim({ scenario, tenantId, phase: "running", step: 0, elapsed: 0, speed: 1, incidentId: id, actionId: null, ending: null, log: [], baseline });
  s.bump();
  advance();
}

let uid = 0;

function makeApi(sim: SimState, step: Step): StepApi {
  const s = useApp.getState();
  const db = s.db;
  const def = scenarioById(sim.scenario);
  const inc = db.incidents.find((i) => i.id === sim.incidentId)!;
  const asset = db.assets.find((a) => a.id === inc.assetIds[0])!;
  const t = sim.tenantId;
  const n = () => `${++uid}`;
  const stamp = () => useApp.getState().clock;
  const requester = db.users.find((u) => u.tenantId === t && u.role === "analyst") ?? db.users.find((u) => u.tenantId === t)!;

  return {
    asset: { name: asset.name, ip: asset.ip }, identity: inc.identities[0], attackerIp: inc.ips[0],
    event(type, severity, outcome, actor, ip) {
      const id = `evt_sim_${n()}`;
      db.events.unshift({ id, tenantId: t, ts: stamp(), source: "cloud_logs", type, actor, assetId: asset.id, ip, severity, outcome, raw: { simulated: true, type, actor, ip, outcome } });
      return id;
    },
    evidence(kind, summary, eventIds = [], confidence = 70) {
      const id = `evd_sim_${n()}`;
      db.evidence.push({ id, tenantId: t, incidentId: inc.id, kind, summary, eventIds, assetId: asset.id, source: step.agent, ts: stamp(), confidence });
      if (!inc.detectionIds.length && eventIds.length) {
        const did = `det_sim_${n()}`;
        db.detections.push({ id: did, tenantId: t, ts: stamp(), rule: def.category, severity: def.severity, confidence, eventIds, incidentId: inc.id, agent: "sentinel" });
        inc.detectionIds.push(did);
      }
      return id;
    },
    narrate(text, evidenceIds) { inc.narrative.push({ text, evidenceIds }); },
    hypothesis(title, likelihood, supporting, contradicting, verdict) {
      db.hypotheses.push({ id: `hyp_sim_${n()}`, tenantId: t, incidentId: inc.id, title, likelihood, supporting, contradicting, verdict });
    },
    run(agent, summary, confidence, tools, deniedTool) {
      const id = `run_sim_${n()}`;
      db.agentRuns.push({ id, tenantId: t, agent, incidentId: inc.id, startedAt: stamp(), durationMs: 900 + confidence * 20, outcome: confidence < 56 ? "escalated" : "success", summary, confidence, tokens: 1800 + confidence * 12, costUsd: 0.02 });
      tools.forEach((tool, i) => db.toolCalls.push({ id: `tc_sim_${n()}_${i}`, tenantId: t, runId: id, tool, allowed: true, args: `incident=${inc.id}`, result: "ok", ts: stamp() }));
      if (deniedTool) db.toolCalls.push({ id: `tc_sim_${n()}_x`, tenantId: t, runId: id, tool: deniedTool, allowed: false, args: `incident=${inc.id}`, result: "Denied: the policy requires human approval. The agent cannot execute.", ts: stamp() });
    },
    setIncident(p) {
      if (p.status) inc.status = p.status;
      if (p.confidence !== undefined) inc.confidence = p.confidence;
      if (p.uncertain !== undefined) inc.escalatedUncertain = p.uncertain;
      if (p.uncertainty) inc.uncertainty = p.uncertainty;
      inc.updatedAt = stamp();
    },
    proposeAction(kind, target, o) {
      const policy = db.policies.find((x) => x.tenantId === t)!;
      const decision = evaluatePolicy(policy, kind, asset.criticality, db.tenants.find((x) => x.id === t)!.killSwitch);
      const required = o.forceApprovals ?? Math.max(1, decision.requiredApprovals);
      const id = `act_sim_${n()}`;
      const requestedAt = stamp();
      db.actions.push({
        id, tenantId: t, incidentId: inc.id, kind, target, assetId: asset.id, risk: o.risk, blastRadius: o.blast, reversible: true, rollbackPlan: o.rollback, reason: o.reason,
        policyMode: required === 2 ? "two_approvers" : "one_approver", policyRule: o.forceApprovals ? "Privileged account changes require two approvers in this scenario." : decision.rule,
        status: "pending_approval", requestedBy: requester.id, requestedAt, expiresAt: new Date(Date.parse(requestedAt) + 24 * 3600000).toISOString(), requiredApprovals: required,
        outcomeNote: null, proposedByAgent: "guardian",
      });
      sim.actionId = id;
      db.audit.unshift({ id: `aud_sim_${n()}`, tenantId: t, ts: requestedAt, actorType: "agent", actor: "Guardian", action: "Proposed action", target: `${id} (${kind})`, outcome: "success", approvalId: null, detail: `Needs ${required} approver${required > 1 ? "s" : ""}. Simulated.` });
      db.notifications.unshift({ id: `ntf_sim_${n()}`, tenantId: t, userId: null, ts: requestedAt, title: "Approval needed", body: `${kind.replace(/_/g, " ")} on ${target} is waiting (simulation).`, severity: "high", read: false, href: null });
    },
    closeVuln() {
      const v = db.vulnerabilities.find((x) => x.assetId === asset.id && (x.status === "open" || x.status === "in_progress"));
      if (v) v.status = "pending_verification";
    },
  };
}

const branchMatches = (b: Branch | undefined, ending: SimEnding | null) => !b || (b === "closed" ? ending === "closed_false_positive" : b === ending);

/** Runs every step that is due, stopping at a gate. Safe to call repeatedly. */
function advance(): void {
  for (let guard = 0; guard < 50; guard++) {
    const s = useApp.getState();
    const sim = s.sim;
    if (!sim || sim.phase === "ended" || sim.phase === "idle" || sim.phase === "paused") return;
    const def = scenarioById(sim.scenario);
    const db = s.db;
    const inc = db.incidents.find((i) => i.id === sim.incidentId);
    if (!inc) { s.setSim(null); return; }

    if (sim.phase === "waiting_approval") {
      const gate = def.steps[sim.step - 1];
      const act = sim.actionId ? db.actions.find((a) => a.id === sim.actionId) : null;
      let ending: SimEnding | null = null;
      if (gate?.gate === "approval") ending = act?.status === "executed" ? "approved" : act?.status === "rejected" ? "rejected" : null;
      else if (gate?.gate === "close" && inc.status === "false_positive") ending = "closed_false_positive";
      if (!ending) return;
      s.setSim({ ...sim, phase: "running", ending });
      s.bump();
      continue;
    }

    const step = def.steps[sim.step];
    if (!step) { finish(sim); return; }
    if (!branchMatches(step.branch, sim.ending)) { s.setSim({ ...sim, step: sim.step + 1 }); continue; }
    if (sim.elapsed < step.at) return;

    const next: SimState = { ...sim, step: sim.step + 1, log: [...sim.log, { at: s.clock, agent: AGENTS[step.agent].name, text: step.text }] };
    step.run?.(makeApi(next, step));
    setAgents(sim.tenantId, step.agent, step.text.slice(0, 90), !!step.gate);
    db.audit.unshift({ id: `aud_sim_${n2()}`, tenantId: sim.tenantId, ts: s.clock, actorType: "agent", actor: AGENTS[step.agent].name, action: "Simulation step", target: sim.incidentId!, outcome: "success", approvalId: null, detail: step.text });
    if (step.gate) next.phase = "waiting_approval";
    s.setSim(next);
    s.bump();
    if (step.gate) return;
  }
}
const n2 = () => `s${++uid}`;

function finish(sim: SimState): void {
  const s = useApp.getState();
  const db = s.db;
  const def = scenarioById(sim.scenario);
  const ending: SimEnding = sim.ending ?? "ignored";
  const rid = `rep_sim_${sim.scenario}`;
  db.reports = db.reports.filter((r) => r.id !== rid);
  db.reports.unshift({ id: rid, tenantId: sim.tenantId, kind: "incident", title: `Incident report: ${def.title} (simulation)`, createdAt: s.clock, incidentId: sim.incidentId, periodDays: 1 });
  setAgents(sim.tenantId, null, "");
  db.notifications.unshift({ id: `ntf_sim_end`, tenantId: sim.tenantId, userId: null, ts: s.clock, title: "Simulation finished", body: `${def.title} ended: ${ending.replace(/_/g, " ")}. A report is ready.`, severity: "info", read: false, href: null });
  s.setSim({ ...sim, phase: "ended", ending });
  s.bump();
}

/** One second of scenario time. The runner calls this on an interval scaled by speed. */
export function simTick(): void {
  const s = useApp.getState();
  const sim = s.sim;
  if (!sim) return;
  if (sim.phase === "running") {
    s.setSim({ ...sim, elapsed: sim.elapsed + 1 });
    s.tick();
  }
  advance();
}

/** Jumps to the next step. Works while paused, which makes it the presenter's "step" button. */
export function simStepOnce(): void {
  const s = useApp.getState();
  const sim = s.sim;
  if (!sim || sim.phase === "ended" || sim.phase === "waiting_approval") return;
  const def = scenarioById(sim.scenario);
  const upcoming = def.steps.slice(sim.step).find((st) => branchMatches(st.branch, sim.ending));
  const wasPaused = sim.phase === "paused";
  s.setSim({ ...sim, phase: "running", elapsed: Math.max(sim.elapsed, upcoming?.at ?? sim.elapsed) });
  advance();
  const after = useApp.getState().sim;
  if (wasPaused && after?.phase === "running") useApp.getState().setSim({ ...after, phase: "paused" });
}

export function simSetSpeed(speed: 1 | 2 | 4): void { const s = useApp.getState(); if (s.sim) s.setSim({ ...s.sim, speed }); }
export function simPause(paused: boolean): void {
  const s = useApp.getState();
  if (s.sim && (s.sim.phase === "running" || s.sim.phase === "paused")) s.setSim({ ...s.sim, phase: paused ? "paused" : "running" });
}
export function simReset(): void {
  const s = useApp.getState();
  if (!s.sim) return;
  purgeSim(s.db, s.sim.tenantId, s.sim.baseline);
  s.setSim(null);
  s.bump();
}
export function simRestart(): void {
  const sim = useApp.getState().sim;
  if (sim) startScenario({ scenario: sim.scenario, tenantId: sim.tenantId });
}
