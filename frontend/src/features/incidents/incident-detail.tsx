"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, Bot, Download, FileSearch, Link2, MessageSquare, ShieldQuestion, ThumbsDown, UserCheck, Wrench } from "lucide-react";
import { AGENTS } from "@/config/agents";
import { can } from "@/domain/permissions";
import { ACTION_LABEL } from "@/domain/policy";
import type { ActionKind, Evidence, IncidentStatus } from "@/domain/schemas";
import { useAction, useService } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { incidentService, type IncidentDetail } from "@/services/incidents";
import { teamService } from "@/services/workspace";
import { Badge, SeverityBadge, StatusBadge, STATUS_LABEL } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, FieldError, Label, Select, Skeleton, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { ErrorPanel, Meter, PageHeader } from "@/components/shared/common";
import { ActionCard } from "@/features/approvals/action-card";
import { downloadText } from "@/lib/utils";
import { fmtAgo, fmtDateTime, fmtTime } from "@/lib/format";
import { useApp } from "@/stores/app-store";

const TL_TONE = { event: "neutral", detection: "warn", agent: "info", action: "accent", approval: "ok", comment: "neutral" } as const;
const REQUESTABLE: ActionKind[] = ["revoke_session", "force_password_reset", "block_ip", "disable_account", "quarantine_asset", "rotate_key"];

export function IncidentDetailView({ slug, id }: { slug: string; id: string }) {
  const ctx = useTenantCtx()!;
  const clock = useApp((s) => s.clock);
  const { data, error, reload } = useService(() => incidentService.get(ctx, id), [ctx.tenantId, ctx.role, id]);
  const team = useService(() => teamService.list(ctx), [ctx.tenantId], can(ctx.role, "team.read"));
  const [evidenceOpen, setEvidenceOpen] = useState<Evidence | null>(null);
  const [fp, setFp] = useState(false);
  const [req, setReq] = useState(false);
  const { run, busy } = useAction();
  const write = !ctx.supportSessionId;

  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <div className="space-y-4" aria-busy="true" aria-label="Loading incident"><Skeleton className="h-12 w-2/3" /><Skeleton className="h-40" /><Skeleton className="h-72" /></div>;

  const { incident: inc } = data;
  const evMap = new Map(data.evidence.map((e) => [e.id, e]));
  const open = !["resolved", "false_positive"].includes(inc.status);
  const owners = (team.data ?? []).filter((u) => u.active && (u.role === "analyst" || u.role === "client_admin"));

  return (
    <>
      <PageHeader back={{ href: `/t/${slug}/incidents`, label: "All incidents" }} title={inc.title}
        description={<span className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs">{inc.id}</span><SeverityBadge severity={inc.severity} /><StatusBadge status={inc.status} /><span>Opened {fmtAgo(inc.createdAt, clock)}</span></span>}
        actions={<Button variant="outline" onClick={async () => { const r = await run(() => incidentService.exportReport(ctx, inc.id)); if (r.ok) downloadText(`${inc.id}-report.txt`, r.value); }} disabled={!can(ctx.role, "report.export")}><Download className="size-4" aria-hidden />Export report</Button>} />

      {inc.escalatedUncertain && (
        <div role="note" className="mb-4 flex items-start gap-3 rounded-xl border border-warn/50 bg-warn-soft px-4 py-3 text-sm"><ShieldQuestion className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden /><div><p className="font-medium text-warn">AEGIS is not sure about this one, so it handed it to a person.</p><p className="mt-0.5 text-muted">{inc.uncertainty}</p></div></div>
      )}
      {inc.status === "false_positive" && inc.falsePositiveReason && (
        <div role="note" className="mb-4 rounded-xl border border-line-strong bg-raised px-4 py-3 text-sm"><span className="font-medium">Closed as a false positive.</span> {inc.falsePositiveReason}</div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader title="What happened" description="Plain-language summary. Each sentence links to the evidence behind it." />
            <div className="space-y-3 p-4 text-sm">
              <p>{inc.summary}</p>
              <ol className="space-y-2.5 border-l-2 border-line pl-4">
                {inc.narrative.map((n, i) => (
                  <li key={i}>
                    <p>{n.text}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {n.evidenceIds.map((eid) => { const e = evMap.get(eid); return e ? <button key={eid} onClick={() => setEvidenceOpen(e)} className="inline-flex items-center gap-1 rounded-md border border-line-strong bg-raised px-1.5 py-0.5 text-xs text-accent hover:bg-line" aria-label={`${e.kind}, open evidence ${eid}`}><FileSearch className="size-3" aria-hidden />{e.kind}</button> : null; })}
                    </div>
                  </li>
                ))}
              </ol>
              <div className="rounded-lg bg-raised p-3">
                <div className="mb-1.5 flex items-center justify-between text-xs"><span className="font-medium">AI confidence</span><span className="tabular font-medium">{inc.confidence}%</span></div>
                <Meter value={inc.confidence} tone={inc.confidence >= 75 ? "ok" : inc.confidence >= 56 ? "warn" : "crit"} label="AI confidence" />
                <p className="mt-2 text-xs text-muted"><span className="font-medium text-fg">What AEGIS does not know: </span>{inc.uncertainty}</p>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Competing explanations" description="AEGIS weighs more than one story. The ruled-out ones show why." />
            <ul className="divide-y divide-line">
              {data.hypotheses.map((h) => (
                <li key={h.id} className="p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{h.title}</span><Badge tone={h.verdict === "leading" ? "ok" : h.verdict === "ruled_out" ? "neutral" : "warn"}>{h.verdict === "ruled_out" ? "Ruled out" : h.verdict === "leading" ? "Leading" : "Plausible"}</Badge><span className="tabular ml-auto text-xs text-muted">{h.likelihood}% likely</span></div>
                  <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                    <div><p className="mb-1 font-medium text-ok">Supports it</p>{h.supporting.length ? h.supporting.map((x) => <EvChip key={x} id={x} map={evMap} onOpen={setEvidenceOpen} />) : <p className="text-dim">Nothing.</p>}</div>
                    <div><p className="mb-1 font-medium text-crit">Argues against it</p>{h.contradicting.length ? h.contradicting.map((x) => <EvChip key={x} id={x} map={evMap} onOpen={setEvidenceOpen} />) : <p className="text-dim">Nothing.</p>}</div>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Timeline" description="Events, detections, agent steps, approvals and comments in order." />
            <ol className="divide-y divide-line">
              {data.timeline.map((t) => (
                <li key={`${t.kind}-${t.refId}`} className="flex gap-3 px-4 py-2.5 text-sm">
                  <span className="tabular w-12 shrink-0 pt-0.5 text-xs text-dim">{fmtTime(t.ts)}</span>
                  <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><Badge tone={TL_TONE[t.kind]}>{t.kind}</Badge><span className="font-medium capitalize">{t.title}</span></div>{t.detail && <p className="mt-0.5 text-xs text-muted">{t.detail}</p>}</div>
                </li>
              ))}
            </ol>
          </Card>

          <Card>
            <CardHeader title="What the agents did" description="Each step, with the tools used. Denied tool calls show the guardrails working." />
            <ul className="divide-y divide-line">
              {data.runs.map((r) => (
                <li key={r.id} className="p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2"><Bot className="size-4 text-info" aria-hidden /><Link href={`/t/${slug}/agents/${r.agent}`} className="font-medium hover:underline">{AGENTS[r.agent].name}</Link><span className="text-xs text-dim">{AGENTS[r.agent].role}</span>
                    {r.outcome !== "success" && <Badge tone={r.outcome === "failed" ? "crit" : "warn"}>{r.outcome.replace("_", " ")}</Badge>}<span className="tabular ml-auto text-xs text-dim">{r.confidence}% confidence, {(r.durationMs / 1000).toFixed(1)}s</span></div>
                  <p className="mt-1.5 text-muted">{r.summary}</p>
                  <ul className="mt-2 space-y-1">{r.toolCalls.map((t) => <li key={t.id} className="flex items-start gap-2 text-xs"><Wrench className="mt-0.5 size-3 shrink-0 text-dim" aria-hidden /><span className="font-mono">{t.tool}</span><span className={t.allowed ? "text-dim" : "text-crit"}>{t.allowed ? "allowed" : t.result}</span></li>)}</ul>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader title="Work this incident" />
            <div className="space-y-3 p-4">
              <div><Label htmlFor="status">Status</Label>
                <Select id="status" value={inc.status} disabled={!can(ctx.role, "incident.update") || !write || busy} onChange={(e) => run(() => incidentService.setStatus(ctx, inc.id, e.target.value as IncidentStatus), "Status updated.")}>
                  {(Object.keys(STATUS_LABEL) as IncidentStatus[]).filter((s) => s !== "false_positive" && s !== "awaiting_approval" || s === inc.status).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</Select></div>
              <div><Label htmlFor="owner">Owner</Label>
                <Select id="owner" value={inc.ownerId ?? ""} disabled={!can(ctx.role, "incident.assign") || !write || busy} onChange={(e) => run(() => incidentService.assign(ctx, [inc.id], e.target.value || null), "Owner updated.")}>
                  <option value="">Unassigned</option>{owners.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></div>
              <div className="flex flex-wrap gap-2 pt-1">
                {can(ctx.role, "action.request") && write && open && <Button size="sm" variant="primary" onClick={() => setReq(true)}><UserCheck className="size-4" aria-hidden />Request action</Button>}
                {can(ctx.role, "incident.false_positive") && write && open && <Button size="sm" variant="outline" onClick={() => setFp(true)}><ThumbsDown className="size-4" aria-hidden />False positive</Button>}
              </div>
              {!write && <p className="text-xs text-warn">Support sessions are read-only.</p>}
            </div>
          </Card>

          <div className="space-y-3">
            <h2 className="px-1 text-sm font-semibold">Actions</h2>
            {data.actions.length === 0 && <p className="rounded-xl border border-dashed border-line-strong p-4 text-sm text-muted">No actions proposed yet.</p>}
            {data.actions.map((a) => <ActionCard key={a.id} action={a} minutesLeft={Math.max(0, Math.round((Date.parse(a.expiresAt) - Date.parse(clock)) / 60000))} />)}
          </div>

          <Card>
            <CardHeader title="Affected assets" />
            <ul className="divide-y divide-line">{data.assets.map((a) => <li key={a.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm"><Link href={`/t/${slug}/assets/${a.id}`} className="font-medium hover:underline">{a.name}</Link><Badge tone={a.criticality === "critical" ? "crit" : a.criticality === "high" ? "high" : "neutral"}>{a.criticality}</Badge></li>)}</ul>
          </Card>

          {data.related.length > 0 && (
            <Card><CardHeader title="Related incidents" /><ul className="divide-y divide-line">{data.related.map((r) => <li key={r.id} className="px-4 py-2.5 text-sm"><Link href={`/t/${slug}/incidents/${r.id}`} className="flex items-center gap-2 hover:underline"><Link2 className="size-3.5 text-dim" aria-hidden /><span className="font-mono text-xs">{r.id}</span><span className="truncate">{r.title}</span></Link></li>)}</ul></Card>
          )}

          <CommentsCard data={data} />
        </div>
      </div>

      <Dialog open={!!evidenceOpen} onOpenChange={(o) => !o && setEvidenceOpen(null)}>
        {evidenceOpen && (
          <DialogContent side="right" title={evidenceOpen.kind} description={`${evidenceOpen.id} from ${AGENTS[evidenceOpen.source as keyof typeof AGENTS]?.name ?? evidenceOpen.source}, ${fmtDateTime(evidenceOpen.ts)}`}>
            <p className="text-sm">{evidenceOpen.summary}</p>
            <p className="mt-3 text-xs text-muted">Confidence in this item: {evidenceOpen.confidence}%</p>
            <h3 className="mb-2 mt-5 text-sm font-semibold">Underlying events</h3>
            <ul className="space-y-2">{data.events.filter((e) => evidenceOpen.eventIds.includes(e.id)).map((e) => <li key={e.id} className="rounded-lg border border-line bg-bg p-3"><p className="text-xs"><span className="font-medium capitalize">{e.type.replace(/_/g, " ")}</span> · {fmtDateTime(e.ts)}</p><pre className="scroll-thin mt-1.5 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] text-muted">{JSON.stringify(e.raw, null, 2)}</pre></li>)}
              {evidenceOpen.eventIds.length === 0 && <li className="text-sm text-muted">This item comes from analysis rather than a single event.</li>}</ul>
          </DialogContent>
        )}
      </Dialog>

      <FalsePositiveDialog open={fp} onOpenChange={setFp} onSubmit={(reason) => run(() => incidentService.markFalsePositive(ctx, inc.id, reason), "Closed as a false positive.")} busy={busy} />
      <RequestActionDialog open={req} onOpenChange={setReq} data={data} busy={busy} onSubmit={(k, a) => run(() => incidentService.requestAction(ctx, inc.id, k, a), "Action requested. Policy decided how it is approved.")} />
    </>
  );
}

function EvChip({ id, map, onOpen }: { id: string; map: Map<string, Evidence>; onOpen: (e: Evidence) => void }) {
  const e = map.get(id);
  if (!e) return null;
  return <button onClick={() => onOpen(e)} className="mb-1 block w-full rounded-md bg-raised px-2 py-1 text-left text-xs hover:bg-line"><span className="font-medium">{e.kind}: </span><span className="text-muted">{e.summary.length > 90 ? e.summary.slice(0, 90) + "..." : e.summary}</span></button>;
}

function CommentsCard({ data }: { data: IncidentDetail }) {
  const ctx = useTenantCtx()!;
  const clock = useApp((s) => s.clock);
  const [text, setText] = useState("");
  const { run, busy } = useAction();
  const canWrite = can(ctx.role, "incident.comment") && !ctx.supportSessionId;
  return (
    <Card>
      <CardHeader title="Comments" />
      <ul className="divide-y divide-line">{data.comments.length === 0 && <li className="px-4 py-4 text-sm text-muted">No comments yet.</li>}{data.comments.map((c) => <li key={c.id} className="px-4 py-3 text-sm"><p className="text-xs text-dim"><span className="font-medium text-fg">{c.authorName}</span> · {fmtAgo(c.at, clock)}</p><p className="mt-1">{c.text}</p></li>)}</ul>
      {canWrite && (
        <form className="space-y-2 border-t border-line p-3" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => incidentService.comment(ctx, data.incident.id, text), "Comment added."); if (r.ok) setText(""); }}>
          <Label htmlFor="comment" className="sr-only">Add a comment</Label><Textarea id="comment" placeholder="Add a note for the team" value={text} onChange={(e) => setText(e.target.value)} />
          <Button type="submit" size="sm" variant="primary" loading={busy} disabled={!text.trim()}><MessageSquare className="size-4" aria-hidden />Comment</Button>
        </form>
      )}
    </Card>
  );
}

function FalsePositiveDialog({ open, onOpenChange, onSubmit, busy }: { open: boolean; onOpenChange: (o: boolean) => void; onSubmit: (r: string) => Promise<{ ok: boolean }>; busy: boolean }) {
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Mark as a false positive?" description="This closes the incident and withdraws any action waiting for approval. The reason is kept in the audit log.">
        <div className="space-y-3"><div><Label htmlFor="fp-reason">Reason</Label><Textarea id="fp-reason" value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={!!err} /><FieldError>{err}</FieldError></div>
          <div className="flex justify-end gap-2"><DialogClose asChild><Button variant="ghost">Cancel</Button></DialogClose>
            <Button variant="primary" loading={busy} onClick={async () => { if (reason.trim().length < 5) { setErr("Please give a reason."); return; } const r = await onSubmit(reason); if (r.ok) { onOpenChange(false); setReason(""); setErr(""); } }}>Close as false positive</Button></div></div>
      </DialogContent>
    </Dialog>
  );
}

function RequestActionDialog({ open, onOpenChange, data, onSubmit, busy }: { open: boolean; onOpenChange: (o: boolean) => void; data: IncidentDetail; onSubmit: (k: ActionKind, assetId: string | null) => Promise<{ ok: boolean }>; busy: boolean }) {
  const [kind, setKind] = useState<ActionKind>("revoke_session");
  const [assetId, setAssetId] = useState(data.assets[0]?.id ?? "");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Request an action" description="Policy decides whether this runs automatically, needs one approver, needs two, or is blocked. You will see which.">
        <div className="space-y-3">
          <div><Label htmlFor="act-kind">Action</Label><Select id="act-kind" value={kind} onChange={(e) => setKind(e.target.value as ActionKind)}>{REQUESTABLE.map((k) => <option key={k} value={k}>{ACTION_LABEL[k]}</option>)}</Select></div>
          <div><Label htmlFor="act-asset">Asset</Label><Select id="act-asset" value={assetId} onChange={(e) => setAssetId(e.target.value)}>{data.assets.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.criticality})</option>)}</Select></div>
          <div className="flex items-start gap-2 rounded-lg bg-raised p-3 text-xs text-muted"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />Simulated. Nothing outside this browser changes.</div>
          <div className="flex justify-end gap-2"><DialogClose asChild><Button variant="ghost">Cancel</Button></DialogClose>
            <Button variant="primary" loading={busy} onClick={async () => { const r = await onSubmit(kind, assetId || null); if (r.ok) onOpenChange(false); }}>Request</Button></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
