import type { Agent, Vulnerability } from "./schemas";

export type ScenarioId = "credential-abuse" | "privilege-escalation" | "vulnerability-exposure" | "false-positive";

export type SimPhase = "idle" | "running" | "paused" | "waiting_approval" | "ended";
export type SimEnding = "approved" | "rejected" | "ignored" | "closed_false_positive" | "verified";

/** Serializable simulation state. Lives in the app store so every screen updates together. */
export interface SimState {
  scenario: ScenarioId;
  tenantId: string;
  phase: SimPhase;
  /** Index of the next step to run. */
  step: number;
  /** Seconds of scenario time elapsed at 1x. */
  elapsed: number;
  speed: 1 | 2 | 4;
  incidentId: string | null;
  actionId: string | null;
  ending: SimEnding | null;
  log: { at: string; agent: string; text: string }[];
  /** Seed values for state a run touches, so reset restores it exactly. */
  baseline: { agents: Agent[]; vulns: { id: string; status: Vulnerability["status"] }[] };
}
