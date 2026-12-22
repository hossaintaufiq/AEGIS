import { beforeEach, describe, expect, it } from "vitest";
import { buildDb } from "@/data";
import type { TenantContext } from "@/domain/context";
import { approvalService } from "@/services/approvals";
import { incidentService } from "@/services/incidents";
import { simPause, simReset, simStepOnce, simTick, startScenario } from "@/sim/engine";
import { useApp } from "@/stores/app-store";

const T = "ten_nodibazar";
const st = () => useApp.getState();
const user = (role: string, not?: string) => st().db.users.find((u) => u.tenantId === T && u.role === role && u.id !== not)!;
const ctx = (role: string, userId = user(role).id): TenantContext => ({ tenantId: T, userId, role: role as TenantContext["role"] });

/** Approves with distinct approvers until policy is satisfied. */
async function approveFully(actionId: string) {
  const act = () => st().db.actions.find((a) => a.id === actionId)!;
  const pool = st().db.users.filter((u) => u.tenantId === T && (u.role === "approver" || u.role === "client_admin") && u.id !== act().requestedBy);
  for (let i = 0; act().status === "pending_approval" && i < pool.length; i++) await approvalService.decide({ tenantId: T, userId: pool[i].id, role: pool[i].role }, actionId, "approved", "ok");
  expect(act().status).toBe("executed");
}

function runUntil(pred: () => boolean, max = 400) {
  for (let i = 0; i < max && !pred(); i++) simTick();
  expect(pred(), "condition reached within tick budget").toBe(true);
}

beforeEach(() => { useApp.setState({ db: buildDb(), dbVersion: 0, sim: null }); });

describe("simulation engine", () => {
  it("pauses at the gate and does nothing until a real approval", async () => {
    startScenario({ scenario: "credential-abuse", tenantId: T });
    runUntil(() => st().sim!.phase === "waiting_approval");
    const stepAtGate = st().sim!.step;
    for (let i = 0; i < 30; i++) simTick();
    expect(st().sim!.phase).toBe("waiting_approval");
    expect(st().sim!.step).toBe(stepAtGate);
    const act = st().db.actions.find((a) => a.id === st().sim!.actionId)!;
    expect(act.status).toBe("pending_approval");

    await approveFully(act.id);
    runUntil(() => st().sim!.phase === "ended");
    expect(st().sim!.ending).toBe("approved");
    const inc = st().db.incidents.find((i) => i.id === "INC-SIM-1")!;
    expect(inc.status).toBe("resolved");
    expect(st().db.reports.some((r) => r.incidentId === "INC-SIM-1")).toBe(true);
  });

  it("takes the reject path and leaves the incident with a person", async () => {
    startScenario({ scenario: "credential-abuse", tenantId: T });
    runUntil(() => st().sim!.phase === "waiting_approval");
    await approvalService.decide(ctx("approver"), st().sim!.actionId!, "rejected", "owner confirmed it was them");
    runUntil(() => st().sim!.phase === "ended");
    expect(st().sim!.ending).toBe("rejected");
    expect(st().db.incidents.find((i) => i.id === "INC-SIM-1")!.status).toBe("investigating");
    expect(st().db.actions.find((a) => a.id === st().sim!.actionId)!.status).toBe("rejected");
  });

  it("privilege escalation needs two different approvers", async () => {
    startScenario({ scenario: "privilege-escalation", tenantId: T });
    runUntil(() => st().sim!.phase === "waiting_approval");
    const id = st().sim!.actionId!;
    expect(st().db.actions.find((a) => a.id === id)!.requiredApprovals).toBe(2);
    const first = user("approver");
    await approvalService.decide(ctx("approver", first.id), id, "approved", "first");
    for (let i = 0; i < 20; i++) simTick();
    expect(st().sim!.phase).toBe("waiting_approval");
    await expect(approvalService.decide(ctx("approver", first.id), id, "approved", "again")).rejects.toMatchObject({ code: "conflict" });
    const second = user("client_admin");
    await approvalService.decide(ctx("client_admin", second.id), id, "approved", "second");
    runUntil(() => st().sim!.phase === "ended");
    expect(st().sim!.ending).toBe("approved");
  });

  it("false positive waits for a person to close it", async () => {
    startScenario({ scenario: "false-positive", tenantId: T });
    runUntil(() => st().sim!.phase === "waiting_approval");
    expect(st().db.actions.some((a) => a.id.includes("sim_"))).toBe(false);
    for (let i = 0; i < 20; i++) simTick();
    expect(st().sim!.phase).toBe("waiting_approval");
    await incidentService.markFalsePositive(ctx("analyst"), "INC-SIM-1", "Marketing campaign explains the spike.");
    runUntil(() => st().sim!.phase === "ended");
    expect(st().sim!.ending).toBe("closed_false_positive");
    expect(st().db.incidents.find((i) => i.id === "INC-SIM-1")!.escalatedUncertain).toBe(true);
  });

  it("vulnerability exposure marks the vulnerability for verification", async () => {
    startScenario({ scenario: "vulnerability-exposure", tenantId: T });
    runUntil(() => st().sim!.phase === "waiting_approval");
    await approveFully(st().sim!.actionId!);
    runUntil(() => st().sim!.phase === "ended");
    expect(st().db.vulnerabilities.some((v) => v.tenantId === T && v.status === "pending_verification")).toBe(true);
  });

  it("supports pause, step and reset, and reset restores the seed exactly", () => {
    const seed = JSON.stringify(st().db);
    startScenario({ scenario: "credential-abuse", tenantId: T });
    simPause(true);
    const e0 = st().sim!.elapsed;
    simTick(); simTick();
    expect(st().sim!.elapsed).toBe(e0);
    const s0 = st().sim!.step;
    simStepOnce();
    expect(st().sim!.step).toBeGreaterThan(s0);
    expect(st().sim!.phase).toBe("paused");
    simReset();
    expect(st().sim).toBeNull();
    expect(JSON.stringify(st().db)).toBe(seed);
  });

  it("is deterministic", () => {
    const logs: string[] = [];
    for (let k = 0; k < 2; k++) {
      useApp.setState({ db: buildDb(), sim: null, clock: "2026-12-22T09:30:00.000Z" });
      startScenario({ scenario: "credential-abuse", tenantId: T });
      runUntil(() => st().sim!.phase === "waiting_approval");
      logs.push(JSON.stringify(st().sim!.log.map((l) => [l.at, l.text])));
    }
    expect(logs[0]).toBe(logs[1]);
  });
});
