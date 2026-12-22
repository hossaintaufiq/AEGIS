"use client";

import Link from "next/link";
import { CheckCircle2, FastForward, Pause, Play, RotateCcw, SkipForward, Square, UserCog } from "lucide-react";
import { demoAccounts } from "@/data";
import { useService } from "@/hooks/use-service";
import { useSession, useTenantCtx } from "@/hooks/use-session";
import { ROLE_LABEL } from "@/domain/permissions";
import { approvalService } from "@/services/approvals";
import { authService } from "@/services/auth";
import { SCENARIOS, scenarioById } from "@/sim/scenarios";
import { simPause, simReset, simRestart, simSetSpeed, simStepOnce, startScenario } from "@/sim/engine";
import { useApp } from "@/stores/app-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/primitives";
import { Meter, PageHeader } from "@/components/shared/common";
import { ActionCard } from "@/features/approvals/action-card";
import { fmtTime } from "@/lib/format";

const END_TEXT = {
  approved: "A person approved the action and AEGIS carried it out and verified it.",
  rejected: "A person rejected the action. AEGIS stopped and handed the incident back.",
  closed_false_positive: "A person closed it as a false positive. AEGIS did not guess.",
  ignored: "The scenario ended without a decision.",
  verified: "Verified.",
} as const;

export function SimulationView({ slug }: { slug: string }) {
  const ctx = useTenantCtx()!;
  const sim = useApp((s) => s.sim);
  const dbVersion = useApp((s) => s.dbVersion);
  const clock = useApp((s) => s.clock);
  const db = useApp((s) => s.db);
  void dbVersion; void clock;
  const { user } = useSession();
  const queue = useService(() => approvalService.queue(ctx), [ctx.tenantId, ctx.userId], !!sim);
  const mine = sim && sim.tenantId === ctx.tenantId ? sim : null;
  const def = mine ? scenarioById(mine.scenario) : null;
  const action = mine?.actionId ? (queue.data ?? []).find((a) => a.id === mine.actionId) : null;
  const actionDone = mine?.actionId ? db.actions.find((a) => a.id === mine.actionId) : null;
  const total = def ? Math.max(...def.steps.map((s) => s.at)) : 1;
  const accounts = demoAccounts(db);
  const approverHint = accounts.filter((a) => (a.role === "approver" || a.role === "client_admin") && a.portal === db.tenants.find((t) => t.id === ctx.tenantId)?.name && a.email !== user?.email);

  return (
    <>
      <PageHeader title="Simulation lab" description="Watch AEGIS handle a staged attack from first signal to verified fix. Everything is simulated: no real system is touched. It pauses and waits for you at the human decision." />

      {!mine && (
        <div className="grid gap-4 md:grid-cols-2">
          {SCENARIOS.map((s) => (
            <Card key={s.id} className="flex flex-col p-5">
              <div className="flex items-center gap-2"><h2 className="font-semibold">{s.title}</h2><Badge tone={s.severity === "critical" ? "crit" : s.severity === "high" ? "high" : "warn"}>{s.severity}</Badge>{s.twoApprovers && <Badge tone="info">Two approvers</Badge>}</div>
              <p className="mt-2 text-sm text-muted">{s.blurb}</p>
              <p className="mt-2 text-xs text-dim"><span className="font-medium text-muted">You will see: </span>{s.teaches}</p>
              <div className="mt-4"><Button variant="primary" onClick={() => startScenario({ scenario: s.id, tenantId: ctx.tenantId })}><Play className="size-4" aria-hidden />Start scenario</Button></div>
            </Card>
          ))}
        </div>
      )}

      {mine && def && (
        <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            <Card>
              <CardHeader title={def.title} description={`Scenario time ${mine.elapsed}s at ${mine.speed}x`}
                action={<Badge tone={mine.phase === "ended" ? "ok" : mine.phase === "waiting_approval" ? "warn" : mine.phase === "paused" ? "neutral" : "accent"} dot>{mine.phase === "waiting_approval" ? "Waiting for you" : mine.phase === "ended" ? "Finished" : mine.phase === "paused" ? "Paused" : "Running"}</Badge>} />
              <div className="space-y-3 p-4">
                <Meter label="Scenario progress" value={mine.phase === "ended" ? 100 : Math.min(98, (mine.elapsed / total) * 100)} tone={mine.phase === "ended" ? "ok" : "accent"} />
                <div className="flex flex-wrap items-center gap-2">
                  {mine.phase !== "ended" && (<>
                    <Button size="sm" variant="outline" onClick={() => simPause(mine.phase !== "paused")} disabled={mine.phase === "waiting_approval"}>{mine.phase === "paused" ? <><Play className="size-4" aria-hidden />Resume</> : <><Pause className="size-4" aria-hidden />Pause</>}</Button>
                    <Button size="sm" variant="outline" onClick={simStepOnce} disabled={mine.phase === "waiting_approval"}><SkipForward className="size-4" aria-hidden />Step</Button>
                    <div role="group" aria-label="Speed" className="flex overflow-hidden rounded-md border border-line-strong">
                      {([1, 2, 4] as const).map((sp) => <button key={sp} onClick={() => simSetSpeed(sp)} aria-pressed={mine.speed === sp} className={`px-3 py-1.5 text-xs font-medium ${mine.speed === sp ? "bg-accent text-accent-fg" : "text-muted hover:bg-raised"}`}>{sp}x</button>)}
                    </div>
                    <FastForward className="size-4 text-dim" aria-hidden />
                  </>)}
                  <Button size="sm" variant="ghost" onClick={simRestart}><RotateCcw className="size-4" aria-hidden />Restart</Button>
                  <Button size="sm" variant="ghost" onClick={simReset}><Square className="size-4" aria-hidden />Reset and exit</Button>
                </div>
              </div>
            </Card>

            {mine.phase === "waiting_approval" && (
              <div role="status" className="rounded-xl border border-warn/50 bg-warn-soft p-4">
                <p className="font-semibold text-warn">AEGIS has stopped and is waiting for a person.</p>
                <p className="mt-1 text-sm text-muted">{def.steps[mine.step - 1]?.gate === "close" ? "AEGIS is not confident enough to act. Open the incident and close it as a false positive, or investigate." : def.twoApprovers ? "This action needs two different approvers, and neither can be the requester. Approve below, then switch to another approver to give the second approval." : "Approve or reject the proposed action below. Time is frozen until you do."}</p>
                {def.twoApprovers && approverHint.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2"><UserCog className="size-4 text-warn" aria-hidden /><span className="text-xs text-muted">Switch to:</span>
                    {approverHint.map((a) => <Button key={a.email} size="sm" variant="outline" onClick={() => authService.switchTo(db.users.find((u) => u.email === a.email)!.id)}>{ROLE_LABEL[a.role]}</Button>)}</div>
                )}
              </div>
            )}

            {action && mine.phase === "waiting_approval" && <ActionCard action={action} incidentHref={`/t/${slug}/incidents/${action.incidentId}`} incidentTitle={action.incidentTitle} minutesLeft={action.minutesLeft} />}
            {!action && actionDone && actionDone.status === "pending_approval" && <p className="text-sm text-muted">This action is waiting for someone with approval rights. Your role: {user ? ROLE_LABEL[user.role] : ""}.</p>}

            {mine.phase === "ended" && (
              <Card className="border-ok/40">
                <div className="flex items-start gap-3 p-4"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden />
                  <div><p className="font-semibold">Scenario finished</p><p className="mt-1 text-sm text-muted">{END_TEXT[mine.ending ?? "ignored"]}</p>
                    <div className="mt-3 flex flex-wrap gap-2"><Button variant="primary" size="sm" asChild><Link href={`/t/${slug}/incidents/${mine.incidentId}`}>Open the incident</Link></Button>
                      <Button variant="outline" size="sm" asChild><Link href={`/t/${slug}/audit`}>See the audit trail</Link></Button></div></div></div>
              </Card>
            )}
          </div>

          <Card className="self-start">
            <CardHeader title="What is happening" description="Live, in order." />
            <ol className="max-h-[560px] divide-y divide-line overflow-y-auto scroll-thin" aria-live="polite">
              {[...mine.log].reverse().map((l, i) => (
                <li key={mine.log.length - i} className="px-4 py-3 text-sm"><p className="text-xs text-dim"><span className="tabular">{fmtTime(l.at)}</span> · <span className="font-medium text-muted">{l.agent}</span></p><p className="mt-0.5">{l.text}</p></li>
              ))}
              {mine.log.length === 0 && <li className="px-4 py-6 text-sm text-muted">Starting...</li>}
            </ol>
            {mine.log.length > 0 && <p className="border-t border-line px-4 py-2 text-xs text-dim">Agents involved: {[...new Set(mine.log.map((l) => l.agent))].join(", ")}</p>}
          </Card>
        </div>
      )}
      {sim && !mine && <p className="mt-4 text-sm text-muted">A simulation is running in another organization.</p>}
      
    </>
  );
}
