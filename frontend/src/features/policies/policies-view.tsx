"use client";

import { useState } from "react";
import { OctagonX, Play } from "lucide-react";
import { can } from "@/domain/permissions";
import { ACTION_LABEL, POLICY_MODE_LABEL, type PolicyDecision } from "@/domain/policy";
import type { ActionKind, Criticality, PolicyMode } from "@/domain/schemas";
import { useAction, useService } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { policyService } from "@/services/workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, CardHeader, Select } from "@/components/ui/primitives";
import { ErrorPanel, PageHeader, TableSkeleton } from "@/components/shared/common";
import { fmtDateTime } from "@/lib/format";
import { useApp } from "@/stores/app-store";

const CRITS: Criticality[] = ["low", "medium", "high", "critical"];
const MODES: PolicyMode[] = ["auto", "one_approver", "two_approvers", "forbidden"];
const MODE_TONE = { auto: "ok", one_approver: "warn", two_approvers: "high", forbidden: "crit" } as const;

export function PoliciesView() {
  const ctx = useTenantCtx()!;
  const users = useApp((s) => s.db.users);
  const { data, error, reload } = useService(() => policyService.get(ctx), [ctx.tenantId]);
  const { run, busy } = useAction();
  const [kill, setKill] = useState(false);
  const [simA, setSimA] = useState<ActionKind>("disable_account");
  const [simC, setSimC] = useState<Criticality>("critical");
  const [result, setResult] = useState<PolicyDecision | null>(null);
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <TableSkeleton rows={6} />;
  const editable = can(ctx.role, "policy.edit") && !ctx.supportSessionId;
  const actions = [...new Set(data.policy.rules.map((r) => r.action))];
  const modeFor = (a: ActionKind, c: Criticality) => data.policy.rules.find((r) => r.action === a && r.criticality === c)?.mode ?? "two_approvers";
  return (
    <>
      <PageHeader title="Policies" description="You decide what AEGIS may do alone, what needs a person, and what is forbidden. The AI proposes. This table decides." />
      <Card className={`mb-4 ${data.killSwitch ? "border-crit/60 bg-crit-soft" : ""}`}>
        <div className="flex flex-wrap items-center gap-3 p-4">
          <OctagonX className={`size-6 ${data.killSwitch ? "text-crit" : "text-dim"}`} aria-hidden />
          <div className="min-w-0 flex-1"><p className="font-semibold">Kill switch {data.killSwitch ? "is ON" : "is off"}</p><p className="text-sm text-muted">{data.killSwitch ? "Every agent action is stopped. Detection and investigation continue." : "One click stops every agent action, immediately. Use it if anything looks wrong."}</p></div>
          {can(ctx.role, "killswitch.toggle") && !ctx.supportSessionId ? <Button variant={data.killSwitch ? "outline" : "danger"} onClick={() => setKill(true)}>{data.killSwitch ? "Turn off" : "Turn on"}</Button> : <Badge>Client Admin only</Badge>}
        </div>
      </Card>
      <Card>
        <CardHeader title="Approval rules" description="What happens when an agent proposes each action, by how critical the asset is." />
        <div className="scroll-thin overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><caption className="sr-only">Approval rules by action and asset criticality</caption>
          <thead><tr className="border-b border-line text-xs text-muted"><th scope="col" className="px-4 py-2.5 text-left font-medium">Action</th>{CRITS.map((c) => <th key={c} scope="col" className="px-3 py-2.5 text-left font-medium capitalize">{c} assets</th>)}</tr></thead>
          <tbody>{actions.map((a) => <tr key={a} className="border-b border-line/60 last:border-0"><th scope="row" className="px-4 py-2.5 text-left font-medium">{ACTION_LABEL[a]}</th>
            {CRITS.map((c) => <td key={c} className="px-3 py-2">{editable ? <Select aria-label={`${ACTION_LABEL[a]} on ${c} assets`} className="h-8 text-xs" value={modeFor(a, c)} disabled={busy} onChange={(e) => run(() => policyService.setRule(ctx, a, c, e.target.value as PolicyMode), "Policy updated.")}>{MODES.map((m) => <option key={m} value={m}>{POLICY_MODE_LABEL[m]}</option>)}</Select> : <Badge tone={MODE_TONE[modeFor(a, c)]}>{POLICY_MODE_LABEL[modeFor(a, c)]}</Badge>}</td>)}</tr>)}</tbody></table></div>
      </Card>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="Try a rule" description="See what would happen without doing anything." />
          <div className="space-y-3 p-4"><div className="grid grid-cols-2 gap-2"><Select aria-label="Action" value={simA} onChange={(e) => setSimA(e.target.value as ActionKind)}>{actions.map((a) => <option key={a} value={a}>{ACTION_LABEL[a]}</option>)}</Select><Select aria-label="Asset criticality" value={simC} onChange={(e) => setSimC(e.target.value as Criticality)}>{CRITS.map((c) => <option key={c} value={c}>{c} asset</option>)}</Select></div>
            <Button size="sm" variant="outline" onClick={async () => setResult(await policyService.simulate(ctx, simA, simC))}><Play className="size-4" aria-hidden />Check</Button>
            {result && <p role="status" className="rounded-lg bg-raised p-3 text-sm"><Badge tone={MODE_TONE[result.mode]}>{POLICY_MODE_LABEL[result.mode]}</Badge><span className="mt-2 block text-muted">{result.explanation}</span></p>}</div></Card>
        <Card><CardHeader title="Change history" /><ul className="divide-y divide-line">{data.policy.history.length === 0 && <li className="p-4 text-sm text-muted">No changes.</li>}{data.policy.history.map((h, i) => <li key={i} className="px-4 py-2.5 text-sm"><p>{h.change}</p><p className="text-xs text-dim">{users.find((u) => u.id === h.by)?.name ?? "Someone"} · {fmtDateTime(h.at)}</p></li>)}</ul></Card>
      </div>
      <Dialog open={kill} onOpenChange={setKill}>
        <DialogContent title={data.killSwitch ? "Turn the kill switch off?" : "Turn the kill switch on?"} description={data.killSwitch ? "Agents may propose and run actions again, under your policy." : "All agent actions stop right away, including ones waiting for approval. Detection continues."}>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setKill(false)}>Cancel</Button><Button variant={data.killSwitch ? "primary" : "danger"} loading={busy} onClick={async () => { const r = await run(() => policyService.setKillSwitch(ctx, !data.killSwitch), data.killSwitch ? "Kill switch off." : "Kill switch on. All agent actions stopped."); if (r.ok) setKill(false); }}>{data.killSwitch ? "Turn off" : "Turn on"}</Button></div>
        </DialogContent>
      </Dialog>
    </>
  );
}
