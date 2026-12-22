import type { Agent, AgentId, SecurityEvent } from "@/types";

/**
 * Coordinates how the specialist agents react to a new event.
 * Pure function: given the current roster and an event, returns the next roster.
 * Deterministic, so the same event stream always yields the same agent behavior.
 */
export function coordinateEvent(agents: Agent[], event: SecurityEvent, now: string): Agent[] {
  const severe = event.severity === "critical" || event.severity === "high";
  const detector = event.source;

  return agents.map((agent) => {
    const base = { ...agent };
    if (agent.id === detector) {
      return touch(base, now, {
        processed: 1,
        task: `Scoring ${event.category.toLowerCase()} on ${event.assetId}`,
        status: agent.status === "degraded" ? "degraded" : "analyzing",
        workload: bump(agent.workload, 3),
      });
    }
    if (agent.id === "command") {
      return touch(base, now, {
        processed: 1,
        task: severe
          ? `Correlating ${event.severity} signal from ${labelOf(detector)}`
          : "Maintaining unified operating picture across 6 assets",
        status: "operational",
        workload: bump(agent.workload, severe ? 4 : 1),
      });
    }
    if (agent.id === "investigator" && severe) {
      return touch(base, now, {
        processed: 1,
        task: `Collecting evidence for ${event.id} on ${event.assetId}`,
        status: "investigating",
        workload: bump(agent.workload, 5),
      });
    }
    if (agent.id === "guardian" && event.severity === "critical") {
      return touch(base, now, {
        processed: 0,
        task: `Preparing containment options for ${event.assetId}`,
        status: "responding",
        workload: bump(agent.workload, 4),
      });
    }
    // Everything else relaxes slightly toward a resting load.
    return { ...base, workload: relax(agent.workload) };
  });
}

/** Periodic idle decay so workloads do not drift upward forever. */
export function relaxAgents(agents: Agent[]): Agent[] {
  return agents.map((a) => ({ ...a, workload: relax(a.workload) }));
}

function labelOf(id: AgentId): string {
  return id.charAt(0).toUpperCase() + id.slice(1);
}

function bump(v: number, d: number) {
  return Math.min(96, v + d);
}

function relax(v: number) {
  return v > 30 ? v - 1 : v;
}

function touch(
  agent: Agent,
  now: string,
  patch: { processed: number; task: string; status: Agent["status"]; workload: number },
): Agent {
  return {
    ...agent,
    lastActivity: now,
    processedEvents: agent.processedEvents + patch.processed,
    currentTask: patch.task,
    status: patch.status,
    workload: patch.workload,
  };
}
