import { create } from "zustand";
import type {
  Agent,
  AgentId,
  AppNotification,
  AuditEvent,
  DetailKind,
  EvidenceItem,
  Incident,
  InfrastructureAsset,
  ScenarioLogEntry,
  ScenarioPhase,
  ScenarioReport,
  SecurityEvent,
  Vulnerability,
  ApprovalGate,
} from "@/types";
import {
  DEMO_AGENTS,
  DEMO_ASSETS,
  DEMO_AUDIT,
  DEMO_INCIDENTS,
  DEMO_NOTIFICATIONS,
  DEMO_VULNERABILITIES,
  ENVIRONMENT_NAME,
  SIM_EPOCH,
} from "@/lib/data/demo-data";
import { generateEvent, seedEvents, statusForAge, SEED_EVENT_COUNT } from "@/lib/simulation/event-generator";
import { coordinateEvent, relaxAgents } from "@/lib/simulation/agent-coordinator";
import { getScenario } from "@/lib/simulation/scenarios";

const EVENT_INTERVAL_TICKS = 4;
const MAX_EVENTS = 300;
const MAX_AUDIT = 250;

export const ENVIRONMENTS = [ENVIRONMENT_NAME, "AEGIS STAGING SIM", "AEGIS PRODUCTION SIM"] as const;

interface ScenarioRun {
  id: string | null;
  phase: ScenarioPhase;
  stepIndex: number;
  wait: number;
  log: ScenarioLogEntry[];
  reasoning: string[];
  evidence: EvidenceItem[];
  gate: ApprovalGate | null;
  decision: "approved" | "rejected" | null;
  report: ScenarioReport | null;
  runCount: number;
}

const IDLE_RUN: ScenarioRun = {
  id: null,
  phase: "idle",
  stepIndex: 0,
  wait: 0,
  log: [],
  reasoning: [],
  evidence: [],
  gate: null,
  decision: null,
  report: null,
  runCount: 0,
};

interface UiState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  reduceMotion: boolean;
  notifyHigh: boolean;
}

interface AegisState {
  clock: string;
  tickCount: number;
  paused: boolean;
  eventSeq: number;
  environment: string;
  events: SecurityEvent[];
  agents: Agent[];
  incidents: Incident[];
  vulnerabilities: Vulnerability[];
  assets: InfrastructureAsset[];
  audit: AuditEvent[];
  notifications: AppNotification[];
  selection: Record<DetailKind, string | null>;
  ui: UiState;
  scenario: ScenarioRun;
  actionPermissions: Record<string, boolean>;

  tick: () => void;
  togglePause: () => void;
  setEnvironment: (env: string) => void;
  toggleSidebar: () => void;
  setMobileNav: (open: boolean) => void;
  setUi: (patch: Partial<UiState>) => void;
  openDetail: (kind: DetailKind, id: string) => void;
  closeDetail: (kind: DetailKind) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  decideIncident: (id: string, decision: "approved" | "rejected") => void;
  agentDemoAction: (id: AgentId, action: string) => void;
  setActionPermission: (id: string, label: string, enabled: boolean) => void;
  selectScenario: (id: string) => void;
  startScenario: () => void;
  decideScenario: (decision: "approved" | "rejected") => void;
  exitScenario: () => void;
  resetDemo: () => void;
}

const initialUi: UiState = { sidebarCollapsed: false, mobileNavOpen: false, reduceMotion: false, notifyHigh: true };
const emptySelection = (): Record<DetailKind, string | null> => ({ agent: null, incident: null, vulnerability: null, asset: null });

function baseState() {
  return {
    clock: SIM_EPOCH,
    tickCount: 0,
    paused: false,
    eventSeq: SEED_EVENT_COUNT,
    events: seedEvents(),
    agents: DEMO_AGENTS,
    incidents: DEMO_INCIDENTS,
    vulnerabilities: DEMO_VULNERABILITIES,
    assets: DEMO_ASSETS,
    audit: DEMO_AUDIT,
    notifications: DEMO_NOTIFICATIONS,
    selection: emptySelection(),
    scenario: IDLE_RUN,
    actionPermissions: {} as Record<string, boolean>,
  };
}

let idCounter = 0;
const nextId = (prefix: string) => `${prefix}-${++idCounter}`;

function addMs(iso: string, ms: number) {
  return new Date(new Date(iso).getTime() + ms).toISOString();
}

function audit(clock: string, a: Omit<AuditEvent, "id" | "timestamp">): AuditEvent {
  return { ...a, id: nextId("AUD-L"), timestamp: clock };
}

function patchAgents(agents: Agent[], patches: Partial<Record<AgentId, { status: Agent["status"]; task: string }>> | undefined, now: string, bumpId?: AgentId) {
  if (!patches && !bumpId) return agents;
  return agents.map((a) => {
    const p = patches?.[a.id];
    const bumped = bumpId === a.id;
    if (!p && !bumped) return a;
    return {
      ...a,
      status: p?.status ?? a.status,
      currentTask: p?.task ?? a.currentTask,
      lastActivity: now,
      processedEvents: a.processedEvents + (bumped ? 1 : 0),
      workload: Math.min(96, a.workload + (p ? 6 : 0)),
    };
  });
}

function restoreAgents(agents: Agent[], ids: AgentId[]): Agent[] {
  return agents.map((a) => {
    if (!ids.includes(a.id)) return a;
    const base = DEMO_AGENTS.find((d) => d.id === a.id)!;
    return { ...a, status: base.status, currentTask: base.currentTask };
  });
}

export const useAegisStore = create<AegisState>((set) => ({
  ...baseState(),
  environment: ENVIRONMENT_NAME,
  ui: initialUi,

  tick: () =>
    set((s) => {
      const clock = addMs(s.clock, 1000);
      const tickCount = s.tickCount + 1;
      const patch: Partial<AegisState> = { clock, tickCount };
      const running = s.scenario.phase === "running" || s.scenario.phase === "awaiting";

      // Age recent events through their lifecycle.
      const nowMs = new Date(clock).getTime();
      let events = s.events;
      if (tickCount % 3 === 0) {
        events = events.map((e) => {
          if (e.incidentId) return e;
          const age = (nowMs - new Date(e.timestamp).getTime()) / 1000;
          if (age > 140) return e;
          const next = statusForAge(e.severity, age);
          return next === e.status ? e : { ...e, status: next };
        });
      }

      // Background telemetry (paused by user, and held still during a scripted scenario).
      if (!s.paused && !running) {
        if (tickCount % EVENT_INTERVAL_TICKS === 0) {
          const ev = generateEvent(s.eventSeq, clock);
          events = [ev, ...events].slice(0, MAX_EVENTS);
          patch.eventSeq = s.eventSeq + 1;
          patch.agents = coordinateEvent(s.agents, ev, clock);
          const severe = ev.severity === "critical" || ev.severity === "high";
          if (severe) {
            patch.audit = [
              audit(clock, { actor: ev.source === "sentinel" ? "Sentinel" : ev.source, actorType: "agent", category: "security-event", action: `Raised ${ev.category.toLowerCase()} event`, target: ev.assetId, outcome: "success", details: ev.summary }),
              ...s.audit,
            ].slice(0, MAX_AUDIT);
            if (s.ui.notifyHigh) {
              patch.notifications = [
                { id: nextId("N"), time: clock, title: `${ev.severity === "critical" ? "Critical" : "High"} event: ${ev.category}`, body: `${ev.summary} on ${ev.assetId}.`, severity: ev.severity, read: false },
                ...s.notifications,
              ].slice(0, 30);
            }
          }
        } else if (tickCount % 5 === 0) {
          patch.agents = relaxAgents(s.agents);
        }

        // Agents settle back to their baseline role once idle for a while.
        if (tickCount % 6 === 0) {
          const agentsNow = patch.agents ?? s.agents;
          patch.agents = agentsNow.map((a) => {
            if (a.status === "degraded" || a.status === "idle" || a.status === "operational") return a;
            const idleFor = (nowMs - new Date(a.lastActivity).getTime()) / 1000;
            if (idleFor < 25) return a;
            const base = DEMO_AGENTS.find((d) => d.id === a.id)!;
            const status = base.status === "analyzing" || base.status === "investigating" || base.status === "responding" ? base.status : "operational";
            return { ...a, status, currentTask: base.currentTask };
          });
        }
      }
      patch.events = events;

      // Scripted scenario state machine.
      if (s.scenario.phase === "running") {
        const next = advanceScenario({ ...s, ...patch, clock } as AegisState);
        Object.assign(patch, next);
      }
      return patch;
    }),

  togglePause: () => set((s) => ({ paused: !s.paused })),
  setEnvironment: (environment) => set({ environment }),
  toggleSidebar: () => set((s) => ({ ui: { ...s.ui, sidebarCollapsed: !s.ui.sidebarCollapsed } })),
  setMobileNav: (open) => set((s) => ({ ui: { ...s.ui, mobileNavOpen: open } })),
  setUi: (patch) => set((s) => ({ ui: { ...s.ui, ...patch } })),
  openDetail: (kind, id) => set((s) => ({ selection: { ...s.selection, [kind]: id } })),
  closeDetail: (kind) => set((s) => ({ selection: { ...s.selection, [kind]: null } })),
  markNotificationRead: (id) => set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
  markAllNotificationsRead: () => set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),

  decideIncident: (id, decision) =>
    set((s) => {
      const inc = s.incidents.find((i) => i.id === id);
      if (!inc || inc.approval !== "pending") return {};
      const approved = decision === "approved";
      const entry = { time: s.clock, actor: "user" as const };
      const incidents = s.incidents.map((i) =>
        i.id !== id
          ? i
          : {
              ...i,
              approval: decision,
              status: approved ? ("contained" as const) : ("investigating" as const),
              timeline: [
                ...i.timeline,
                { ...entry, text: approved ? "Operator approved containment. Guardian executed it (SIMULATED)." : "Operator rejected containment. Investigation continues." },
              ],
              audit: [...i.audit, { ...entry, text: approved ? "Containment approved (simulated)" : "Containment rejected" }],
            },
      );
      return {
        incidents,
        audit: [
          audit(s.clock, { actor: "Operator (demo user)", actorType: "user", category: "approval", action: approved ? "Approved containment" : "Rejected containment", target: id, outcome: approved ? "simulated" : "denied", details: approved ? "Simulated containment executed by Guardian. No real system was changed." : "Containment proposal rejected." }),
          ...s.audit,
        ].slice(0, MAX_AUDIT),
        agents: patchAgents(s.agents, { guardian: { status: approved ? "responding" : "operational", task: approved ? `Executing simulated containment for ${id}` : "Standing by" } }, s.clock),
        notifications: s.notifications.map((n) => (n.link?.id === id ? { ...n, read: true } : n)),
      };
    }),

  agentDemoAction: (id, action) =>
    set((s) => {
      const agent = s.agents.find((a) => a.id === id);
      if (!agent) return {};
      return {
        agents: s.agents.map((a) =>
          a.id !== id
            ? a
            : {
                ...a,
                lastActivity: s.clock,
                history: [{ time: s.clock, task: `${action} (demo operation)` }, ...a.history].slice(0, 12),
                comms: [{ time: s.clock, with: "command" as const, direction: "sent" as const, message: `${action} completed. Demo operation, no real system touched.` }, ...a.comms].slice(0, 12),
              },
        ),
        audit: [
          audit(s.clock, { actor: "Operator (demo user)", actorType: "user", category: "user-action", action, target: agent.name, outcome: "simulated", details: "Demo operation. No real system was contacted." }),
          ...s.audit,
        ].slice(0, MAX_AUDIT),
      };
    }),

  setActionPermission: (id, label, enabled) =>
    set((s) => ({
      actionPermissions: { ...s.actionPermissions, [id]: enabled },
      audit: [
        audit(s.clock, { actor: "Admin (demo user)", actorType: "user", category: "config-change", action: enabled ? "Enabled action permission" : "Disabled action permission", target: label, outcome: "simulated", details: "Limited action permission changed in the demo. Approval policy still applies. No real credential involved." }),
        ...s.audit,
      ].slice(0, MAX_AUDIT),
    })),

  selectScenario: (id) =>
    set((s) => {
      const sc = getScenario(id);
      if (!sc) return {};
      // Selecting a scenario while one is running cleans up the old one first.
      return { ...cleanupScenario(s), scenario: { ...IDLE_RUN, id, phase: "intro", runCount: s.scenario.runCount } };
    }),

  startScenario: () =>
    set((s) => {
      const sc = s.scenario.id ? getScenario(s.scenario.id) : undefined;
      if (!sc) return {};
      const cleaned = cleanupScenario(s);
      const vulnerabilities = sc.id === "vulnerability-exposure"
        ? s.vulnerabilities.map((v) => (v.id === "DEMO-VULN-2026-007" ? { ...v, status: "open" as const } : v))
        : s.vulnerabilities;
      return {
        ...cleaned,
        vulnerabilities,
        audit: [
          audit(s.clock, { actor: "Operator (demo user)", actorType: "user", category: "user-action", action: "Started security simulation", target: `Scenario ${sc.code}: ${sc.title}`, outcome: "simulated", details: "Scripted, deterministic demonstration. No real systems are touched." }),
          ...s.audit,
        ].slice(0, MAX_AUDIT),
        scenario: { ...IDLE_RUN, id: sc.id, phase: "running", wait: sc.steps[0].delay, runCount: s.scenario.runCount + 1 },
      };
    }),

  decideScenario: (decision) =>
    set((s) => {
      const sc = s.scenario.id ? getScenario(s.scenario.id) : undefined;
      if (!sc || s.scenario.phase !== "awaiting") return {};
      const approved = decision === "approved";
      const incId = `INC-SIM-${sc.code}`;
      const text = approved ? "Operator approved the proposed action (SIMULATED)." : "Operator rejected the proposed action.";
      const report = approved ? sc.outcomeApproved : sc.outcomeRejected;
      const incidents = s.incidents.map((i) =>
        i.id !== incId
          ? i
          : {
              ...i,
              approval: decision,
              status: approved ? ("contained" as const) : ("investigating" as const),
              timeline: [...i.timeline, { time: s.clock, actor: "user" as const, text }],
              audit: [...i.audit, { time: s.clock, actor: "user" as const, text }],
            },
      );
      const vulnerabilities =
        approved && sc.id === "vulnerability-exposure"
          ? s.vulnerabilities.map((v) => (v.id === "DEMO-VULN-2026-007" ? { ...v, status: "pending-verification" as const } : v))
          : s.vulnerabilities;
      return {
        incidents,
        vulnerabilities,
        events: s.events.map((e) => (e.incidentId === incId ? { ...e, status: approved ? ("contained" as const) : ("investigating" as const) } : e)),
        agents: patchAgents(
          s.agents,
          approved
            ? { guardian: { status: "responding", task: "Executing approved action (simulated)" }, recovery: { status: "analyzing", task: "Verifying outcome" } }
            : { guardian: { status: "operational", task: "Standing by" }, investigator: { status: "investigating", task: "Continuing passive monitoring" } },
          s.clock,
        ),
        audit: [
          audit(s.clock, { actor: "Operator (demo user)", actorType: "user", category: "approval", action: approved ? "Approved simulated response" : "Rejected simulated response", target: incId, outcome: approved ? "simulated" : "denied", details: sc.steps[sc.steps.length - 1].gate?.title ?? "" }),
          ...s.audit,
        ].slice(0, MAX_AUDIT),
        scenario: {
          ...s.scenario,
          phase: "done",
          decision,
          report,
          gate: null,
          log: [...s.scenario.log, { id: nextId("L"), time: s.clock, actor: "recovery", text: approved ? "Recovery verified the simulated outcome. Final report ready." : "Decision recorded. Final report ready." }],
        },
      };
    }),

  exitScenario: () => set((s) => ({ ...cleanupScenarioAgents(s), scenario: { ...IDLE_RUN, runCount: s.scenario.runCount } })),

  resetDemo: () => set((s) => ({ ...baseState(), environment: ENVIRONMENT_NAME, ui: s.ui, scenario: IDLE_RUN })),
}));

/** Removes artifacts of a previous scripted run so replays are clean and reproducible. */
function cleanupScenario(s: AegisState): Partial<AegisState> {
  const prev = s.scenario.id ? getScenario(s.scenario.id) : undefined;
  if (!prev) return {};
  const prefix = `SIM-${prev.code}`;
  return {
    events: s.events.filter((e) => !e.id.includes(prefix)),
    incidents: s.incidents.filter((i) => i.id !== `INC-${prefix}`),
    ...cleanupScenarioAgents(s),
  };
}

function cleanupScenarioAgents(s: AegisState): Partial<AegisState> {
  const prev = s.scenario.id ? getScenario(s.scenario.id) : undefined;
  if (!prev) return {};
  return { agents: restoreAgents(s.agents, prev.agentsInvolved) };
}

/** Executes the next scripted step once its delay has elapsed. */
function advanceScenario(s: AegisState): Partial<AegisState> {
  const sc = s.scenario.id ? getScenario(s.scenario.id) : undefined;
  if (!sc) return {};
  const run = s.scenario;
  const wait = run.wait - 1;
  if (wait > 0) return { scenario: { ...run, wait } };

  const step = sc.steps[run.stepIndex];
  const clock = s.clock;
  const idx = run.stepIndex;
  const code = sc.code;
  const incId = `INC-SIM-${code}`;
  const isLast = idx === sc.steps.length - 1;

  let events = s.events;
  if (step.event) {
    const ev: SecurityEvent = {
      id: `EVT-SIM-${code}-${idx + 1}`,
      timestamp: clock,
      category: step.event.category,
      assetId: step.event.assetId,
      severity: step.event.severity,
      source: step.event.source,
      status: "investigating",
      summary: step.event.summary,
      incidentId: incId,
    };
    events = [ev, ...events].slice(0, MAX_EVENTS);
  }

  const logEntry = { time: clock, actor: step.actor, text: step.log };
  const existing = s.incidents.find((i) => i.id === incId);
  const status = step.gate ? ("containment-pending" as const) : idx >= 2 ? ("investigating" as const) : ("detected" as const);
  const base: Incident = existing ?? {
    id: incId,
    title: sc.incident.title,
    severity: sc.incident.severity,
    assetId: sc.incident.assetId,
    detectedAt: clock,
    assignedAgent: "investigator",
    status: "detected",
    summary: sc.incident.summary,
    affectedAssets: [sc.incident.assetId],
    involvedAgents: [],
    timeline: [],
    evidence: [],
    findings: [],
    recommendedResponse: sc.incident.recommendedResponse,
    approval: "not-required",
    audit: [],
    simulated: true,
  };
  const involved = base.involvedAgents.includes(step.actor) ? base.involvedAgents : [...base.involvedAgents, step.actor];
  const updated: Incident = {
    ...base,
    status,
    involvedAgents: involved,
    timeline: [...base.timeline, logEntry],
    evidence: step.evidence ? [...base.evidence, step.evidence] : base.evidence,
    findings: step.reasoning ? [...base.findings, step.reasoning] : base.findings,
    approval: step.gate ? "pending" : base.approval,
    audit: [...base.audit, { ...logEntry, text: `Step ${idx + 1}: ${step.log}` }],
  };
  const incidents = existing ? s.incidents.map((i) => (i.id === incId ? updated : i)) : [updated, ...s.incidents];

  const nextWait = isLast ? 0 : sc.steps[idx + 1].delay;
  const phase: ScenarioPhase = step.gate ? "awaiting" : "running";

  return {
    events,
    incidents,
    agents: patchAgents(s.agents, step.agentStates, clock, step.actor),
    audit: [
      audit(clock, { actor: step.actor.charAt(0).toUpperCase() + step.actor.slice(1), actorType: "agent", category: "agent-activity", action: step.log, target: incId, outcome: "simulated", details: "Scripted simulation step." }),
      ...s.audit,
    ].slice(0, MAX_AUDIT),
    scenario: {
      ...run,
      phase,
      stepIndex: idx + 1,
      wait: nextWait,
      log: [...run.log, { id: `${incId}-${idx}`, time: clock, actor: step.actor, text: step.log }],
      reasoning: step.reasoning ? [...run.reasoning, step.reasoning] : run.reasoning,
      evidence: step.evidence ? [...run.evidence, step.evidence] : run.evidence,
      gate: step.gate ?? null,
    },
  };
}
