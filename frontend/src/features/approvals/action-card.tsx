"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Clock, Lock, ShieldAlert, Undo2, Users, X } from "lucide-react";
import { can } from "@/domain/permissions";
import { ACTION_LABEL, POLICY_MODE_LABEL } from "@/domain/policy";
import { useAction } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { approvalService } from "@/services/approvals";
import type { ActionView } from "@/services/incidents";
import { ActionStatusBadge, Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { FieldError, Label, Textarea } from "@/components/ui/primitives";
import { fmtAgo } from "@/lib/format";
import { useApp } from "@/stores/app-store";

const RISK_TONE = { low: "ok", medium: "warn", high: "high", critical: "crit" } as const;

/** One proposed action: what, why, how big, how to undo, and who still has to sign off. */
export function ActionCard({ action, incidentHref, incidentTitle, minutesLeft }: { action: ActionView; incidentHref?: string; incidentTitle?: string; minutesLeft?: number }) {
  const ctx = useTenantCtx()!;
  const clock = useApp((s) => s.clock);
  const killSwitch = useApp((s) => s.db.tenants.find((t) => t.id === ctx.tenantId)?.killSwitch);
  const [mode, setMode] = useState<"approved" | "rejected" | null>(null);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const { run, busy } = useAction();

  const pending = action.status === "pending_approval";
  const approvedBy = action.approvals.filter((p) => p.decision === "approved");
  const mayApprove = can(ctx.role, "action.approve") && !ctx.supportSessionId;
  const isRequester = action.requestedBy === ctx.userId;
  const already = action.approvals.some((p) => p.approverId === ctx.userId);
  const blocked = !pending ? null : killSwitch ? "The kill switch is on, so no action can run." : isRequester ? "You requested this action, so someone else must approve it." : already ? "You have already decided on this action." : null;

  const submit = async () => {
    if (mode === "rejected" && note.trim().length < 5) { setErr("Add a short reason so the requester knows why."); return; }
    const r = await run(() => approvalService.decide(ctx, action.id, mode!, note), mode === "approved" ? "Decision recorded." : "Action rejected.");
    if (r.ok) { setMode(null); setNote(""); setErr(""); }
  };

  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{ACTION_LABEL[action.kind]}<span className="font-normal text-muted"> on </span><span className="font-mono text-[13px]">{action.target}</span></p>
          {incidentHref && <p className="mt-0.5 text-xs text-muted">For <Link href={incidentHref} className="text-accent underline underline-offset-2">{action.incidentId}</Link>{incidentTitle ? `: ${incidentTitle}` : ""}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5"><Badge tone={RISK_TONE[action.risk]}>{action.risk} risk</Badge><ActionStatusBadge status={action.status} /></div>
      </div>

      <p className="mt-3 text-sm">{action.reason}</p>

      <dl className="mt-3 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
        <div><dt className="text-dim">Blast radius</dt><dd className="mt-0.5 text-muted">{action.blastRadius}</dd></div>
        <div><dt className="flex items-center gap-1 text-dim"><Undo2 className="size-3" aria-hidden />{action.reversible ? "Reversible" : "Not reversible"}</dt><dd className="mt-0.5 text-muted">{action.rollbackPlan}</dd></div>
        <div><dt className="text-dim">Why a person is asked</dt><dd className="mt-0.5 text-muted">{POLICY_MODE_LABEL[action.policyMode]}. {action.policyRule}</dd></div>
        <div><dt className="text-dim">Requested</dt><dd className="mt-0.5 text-muted">{fmtAgo(action.requestedAt, clock)} by {action.proposedByAgent ? "Guardian (agent)" : action.requesterName}{pending && minutesLeft !== undefined ? `, expires in ${minutesLeft >= 60 ? `${Math.round(minutesLeft / 60)} h` : `${minutesLeft} min`}` : ""}</dd></div>
      </dl>

      {action.requiredApprovals > 0 && (
        <div className="mt-3 rounded-lg bg-raised px-3 py-2 text-xs" aria-label="Approval progress">
          <p className="flex items-center gap-1.5 font-medium"><Users className="size-3.5" aria-hidden />{approvedBy.length} of {action.requiredApprovals} approval{action.requiredApprovals > 1 ? "s" : ""}{action.requiredApprovals > 1 && " (two different people required)"}</p>
          {action.approvals.length > 0 && <ul className="mt-1.5 space-y-0.5 text-muted">{action.approvals.map((p) => <li key={p.id} className="flex items-center gap-1.5">{p.decision === "approved" ? <Check className="size-3 text-ok" aria-label="Approved" /> : <X className="size-3 text-crit" aria-label="Rejected" />}{p.approverName}: {p.note}</li>)}</ul>}
        </div>
      )}
      {action.outcomeNote && !pending && <p className="mt-3 text-xs text-muted">{action.outcomeNote}</p>}

      {pending && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          {blocked ? <p className="flex items-center gap-1.5 text-xs text-warn"><Lock className="size-3.5" aria-hidden />{blocked}</p>
            : mayApprove ? (<><Button variant="primary" size="sm" onClick={() => { setMode("approved"); setErr(""); }}><Check className="size-4" aria-hidden />Approve</Button><Button variant="outline" size="sm" onClick={() => { setMode("rejected"); setErr(""); }}><X className="size-4" aria-hidden />Reject</Button></>)
            : <p className="flex items-center gap-1.5 text-xs text-muted"><Clock className="size-3.5" aria-hidden />Waiting for an approver. Your role can view but not decide.</p>}
        </div>
      )}

      <Dialog open={mode !== null} onOpenChange={(o) => !o && setMode(null)}>
        <DialogContent title={mode === "approved" ? "Approve this action?" : "Reject this action?"} description={`${ACTION_LABEL[action.kind]} on ${action.target}. ${mode === "approved" ? "It is simulated here: no real system changes." : "The agent will not run it."}`}>
          <div className="space-y-3">
            <div className="flex items-start gap-2 rounded-lg bg-raised p-3 text-xs text-muted"><ShieldAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden /><span>{action.blastRadius} {action.reversible ? action.rollbackPlan : ""}</span></div>
            <div><Label htmlFor={`note-${action.id}`}>{mode === "approved" ? "Note (optional)" : "Reason"}</Label><Textarea id={`note-${action.id}`} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={!!err} /><FieldError>{err}</FieldError></div>
            <div className="flex justify-end gap-2"><DialogClose asChild><Button variant="ghost">Cancel</Button></DialogClose><Button variant={mode === "approved" ? "primary" : "danger"} loading={busy} onClick={submit}>{mode === "approved" ? "Approve" : "Reject"}</Button></div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
