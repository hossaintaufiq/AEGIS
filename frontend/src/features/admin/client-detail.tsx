"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, PauseCircle, PlayCircle } from "lucide-react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { can } from "@/domain/permissions";
import type { PlanId } from "@/domain/schemas";
import { useAction, useService } from "@/hooks/use-service";
import { useAdminCtx } from "@/hooks/use-session";
import { adminService } from "@/services/admin";
import { authService } from "@/services/auth";
import { useApp } from "@/stores/app-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, CardHeader, FieldError, Input, Label, Select, Textarea } from "@/components/ui/primitives";
import { Switch } from "@/components/ui/switch";
import { BarsChart } from "@/components/charts/charts";
import { ErrorPanel, PageHeader, Stat, TableSkeleton } from "@/components/shared/common";
import { fmtAgo, fmtDate, fmtDateTime } from "@/lib/format";
import { fmtNumber, fmtUsd } from "@/lib/utils";
import { MetadataNote, STATUS_TONE } from "./overview-clients";

const FLAGS: Record<string, string> = { ask_aegis: "Ask AEGIS", simulation_lab: "Simulation lab", two_person_approval: "Two-person approval default", siem_export: "SIEM export" };

export function ClientDetail({ id }: { id: string }) {
  const ctx = useAdminCtx()!;
  const router = useRouter();
  const clock = useApp((s) => s.clock);
  const maxMin = useApp((s) => s.platform.maxSupportMinutes);
  const { data, error, reload } = useService(() => adminService.client(ctx, id), [ctx.userId, id]);
  const { run, busy } = useAction();
  const [support, setSupport] = useState(false);
  const [suspend, setSuspend] = useState(false);
  const [reason, setReason] = useState("");
  const [minutes, setMinutes] = useState<15 | 30 | 60>(15);
  const [err, setErr] = useState("");
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <TableSkeleton rows={6} />;
  const t = data.row.tenant;
  const canSupport = can(ctx.role, "admin.support_access") && t.status !== "suspended";
  const startSupport = async () => {
    if (reason.trim().length < 10) { setErr("Give a reason of at least 10 characters. It is shown to the client."); return; }
    const r = await run(() => authService.startSupportSession(ctx.userId, t.id, reason, minutes), "Support session started. Read-only.");
    if (r.ok) router.push(`/t/${t.slug}`); else setErr(r.error.message);
  };
  return (
    <>
      <PageHeader back={{ href: "/admin/clients", label: "All clients" }} title={t.name} description={<span className="flex flex-wrap items-center gap-2"><Badge tone={STATUS_TONE[t.status]} dot>{t.status}</Badge><span className="capitalize">{t.plan} plan</span><span>{t.industry}</span><span className="font-mono text-xs">{t.domain}</span></span>}
        actions={<>
          {canSupport && <Button variant="primary" onClick={() => { setErr(""); setSupport(true); }}><Eye className="size-4" aria-hidden />Start support session</Button>}
          {can(ctx.role, "admin.clients.suspend") && (t.status === "suspended" ? <Button variant="outline" loading={busy} onClick={() => run(() => adminService.setStatus(ctx, t.id, "active", ""), "Client reactivated.")}><PlayCircle className="size-4" aria-hidden />Reactivate</Button> : <Button variant="outline" onClick={() => setSuspend(true)}><PauseCircle className="size-4" aria-hidden />Suspend</Button>)}
        </>} />
      <MetadataNote />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Users" value={data.row.users} /><Stat label="Assets" value={data.row.assets} /><Stat label="Open incidents" value={data.row.openIncidents} sub="count only" />
        <Stat label="Events per day" value={fmtNumber(data.row.eventsPerDay)} /><Stat label="Monthly revenue" value={fmtUsd(t.mrr)} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="Events per day, last 30 days" /><div className="p-4"><BarsChart data={data.usage} xKey="day" yKey="events" label="Bar chart of events per day for this client" height={170} /></div></Card>
        <Card><CardHeader title="Integration health" /><ul className="divide-y divide-line">{data.integrations.length === 0 && <li className="p-4 text-sm text-muted">Nothing connected.</li>}{data.integrations.map((i) => <li key={i.id} className="flex items-center gap-2 px-4 py-2.5 text-sm"><span className="flex-1">{i.name}</span><span className="text-xs text-dim">{i.lastEventAt ? fmtAgo(i.lastEventAt, clock) : "never"}</span><Badge tone={i.status === "connected" ? "ok" : i.status === "degraded" ? "warn" : "neutral"} dot>{i.status}</Badge></li>)}</ul></Card>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card><CardHeader title="Account" /><dl className="space-y-2 p-4 text-sm">{[["Deployment", t.deployment.replace("_", " ")], ["Region", t.region], ["Created", fmtDate(t.createdAt)], ["Renews", fmtDate(t.renewalAt)], ["Client admins", data.admins.map((a) => a.name).join(", ") || "None"]].map(([k, v]) => <div key={k}><dt className="text-xs text-dim">{k}</dt><dd className="capitalize">{v}</dd></div>)}
</dl>
          {can(ctx.role, "admin.clients.plan") && <div className="px-4 pb-4"><Label htmlFor="plan">Plan</Label><Select id="plan" value={t.plan} disabled={busy} onChange={(e) => run(() => adminService.setPlan(ctx, t.id, e.target.value as PlanId), "Plan changed.")}><option value="trial">Trial</option><option value="growth">Growth</option><option value="enterprise">Enterprise</option></Select></div>}</Card>
        <Card><CardHeader title="Feature flags" /><ul className="divide-y divide-line">{Object.entries(FLAGS).map(([k, l]) => <li key={k} className="flex items-center justify-between px-4 py-2.5 text-sm"><span>{l}</span><Switch checked={!!t.featureFlags[k]} disabled={!can(ctx.role, "admin.clients.plan") || busy} aria-label={l} onCheckedChange={(v) => run(() => adminService.setFlag(ctx, t.id, k, v), "Flag updated.")} /></li>)}</ul></Card>
        <Card><CardHeader title="Invoices" /><ul className="divide-y divide-line">{data.invoices.length === 0 && <li className="p-4 text-sm text-muted">No invoices.</li>}{data.invoices.map((i) => <li key={i.id} className="flex items-center gap-2 px-4 py-2.5 text-sm"><span className="flex-1">{i.period}</span><span className="tabular">{fmtUsd(i.amount)}</span><Badge tone={i.status === "paid" ? "ok" : i.status === "open" ? "warn" : "crit"}>{i.status}</Badge></li>)}</ul></Card>
      </div>
      <Card className="mt-4"><CardHeader title="Support access history" description="Every session is read-only, time-boxed and visible to the client." />
        <ul className="divide-y divide-line">{data.sessions.length === 0 && <li className="p-4 text-sm text-muted">No support sessions.</li>}{data.sessions.map((s) => <li key={s.id} className="px-4 py-3 text-sm"><p><span className="font-medium">{s.adminName}</span> <span className="text-muted">({Math.round((Date.parse(s.expiresAt) - Date.parse(s.startedAt)) / 60000)} min)</span></p><p className="text-xs text-muted">{s.reason}</p><p className="text-xs text-dim">{fmtDateTime(s.startedAt)}{s.endedAt ? ` to ${fmtDateTime(s.endedAt)}` : " (active)"}</p></li>)}</ul></Card>

      <Dialog open={support} onOpenChange={setSupport}>
        <DialogContent title="Start a support session" description={`You will see ${t.name}'s workspace read-only. They will see this reason and the session in their audit log.`}>
          <div className="space-y-3">
            <div><Label htmlFor="why">Reason</Label><Textarea id="why" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: investigate delayed SIEM export feed" aria-invalid={!!err} /><FieldError>{err}</FieldError></div>
            <div><Label htmlFor="dur">Duration</Label><Select id="dur" value={minutes} onChange={(e) => setMinutes(Number(e.target.value) as 15 | 30 | 60)}>{([15, 30, 60] as const).filter((m) => m <= maxMin).map((m) => <option key={m} value={m}>{m} minutes</option>)}</Select></div>
            <p className="rounded-lg bg-raised p-3 text-xs text-muted">Read-only. Ends automatically. You cannot approve actions or change anything.</p>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setSupport(false)}>Cancel</Button><Button variant="primary" loading={busy} onClick={startSupport}>Start session</Button></div>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={suspend} onOpenChange={setSuspend}>
        <DialogContent title={`Suspend ${t.name}?`} description="Their users can no longer sign in and all agent actions stop. Data is kept. You can reactivate at any time.">
          <div className="space-y-3"><div><Label htmlFor="sr">Reason</Label><Textarea id="sr" value={reason} onChange={(e) => setReason(e.target.value)} /></div>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setSuspend(false)}>Cancel</Button><Button variant="danger" loading={busy} onClick={async () => { const r = await run(() => adminService.setStatus(ctx, t.id, "suspended", reason), "Client suspended."); if (r.ok) { setSuspend(false); setReason(""); } }}>Suspend</Button></div></div>
        </DialogContent>
      </Dialog>
    </>
  );
}

const schema = z.object({
  name: z.string().min(2, "Enter the organization name."), industry: z.string().min(2, "Enter the industry."), domain: z.string().regex(/^[a-z0-9.-]+\.example$/, "Use a .example domain in the demo."),
  plan: z.enum(["trial", "growth", "enterprise"]), deployment: z.enum(["shared_cloud", "private_cloud", "self_hosted"]), region: z.string().min(2),
  adminName: z.string().min(2, "Enter the admin's name."), adminEmail: z.string().email("Enter a valid email."),
});
type Form = z.infer<typeof schema>;

export function NewClient() {
  const ctx = useAdminCtx()!;
  const router = useRouter();
  const { run, busy } = useAction();
  const [step, setStep] = useState(0);
  const { register, handleSubmit, trigger, getValues, setError, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { plan: "growth", deployment: "shared_cloud", region: "eu-west", industry: "", name: "", domain: "", adminName: "", adminEmail: "" } });
  const steps: (keyof Form)[][] = [["name", "industry", "domain"], ["plan", "deployment", "region"], ["adminName", "adminEmail"]];
  const next = async () => { if (await trigger(steps[step])) setStep(step + 1); };
  const submit = async (v: Form) => { const r = await run(() => adminService.create(ctx, v), `${v.name} created. Invite sent.`); if (r.ok) router.push(`/admin/clients/${r.value.id}`); else setError("adminEmail", { message: r.error.message }); };
  const field = (k: keyof Form, label: string, type = "text") => <div key={k}><Label htmlFor={k}>{label}</Label><Input id={k} type={type} {...register(k)} aria-invalid={!!errors[k]} /><FieldError>{errors[k]?.message}</FieldError></div>;
  const v = getValues();
  return (
    <>
      <PageHeader back={{ href: "/admin/clients", label: "All clients" }} title="New client" description="Creates an isolated workspace with default agents and policy. The client's admin receives an invite." />
      <Card className="max-w-xl">
        <ol className="flex gap-1 border-b border-line p-3 text-xs" aria-label="Steps">{["Organization", "Plan and hosting", "First admin", "Review"].map((s, i) => <li key={s} aria-current={i === step ? "step" : undefined} className={`flex-1 rounded px-2 py-1 text-center ${i === step ? "bg-accent text-accent-fg" : i < step ? "bg-ok-soft text-ok" : "bg-raised text-dim"}`}>{s}</li>)}</ol>
        <form onSubmit={handleSubmit(submit)} className="space-y-4 p-5" noValidate>
          {step === 0 && <>{field("name", "Organization name")}{field("industry", "Industry")}{field("domain", "Primary domain (.example)")}</>}
          {step === 1 && <><div><Label htmlFor="plan">Plan</Label><Select id="plan" {...register("plan")}><option value="trial">Trial</option><option value="growth">Growth</option><option value="enterprise">Enterprise</option></Select></div>
            <div><Label htmlFor="deployment">Deployment</Label><Select id="deployment" {...register("deployment")}><option value="shared_cloud">Shared cloud</option><option value="private_cloud">Private cloud</option><option value="self_hosted">Self-hosted</option></Select></div>
            <div><Label htmlFor="region">Region</Label><Select id="region" {...register("region")}>{["eu-west", "eu-central", "uk-south", "us-east", "us-west", "ap-south"].map((r) => <option key={r}>{r}</option>)}</Select></div></>}
          {step === 2 && <>{field("adminName", "Admin name")}{field("adminEmail", "Admin email", "email")}</>}
          {step === 3 && <dl className="space-y-2 text-sm">{([["Organization", v.name], ["Industry", v.industry], ["Domain", v.domain], ["Plan", v.plan], ["Deployment", v.deployment.replace("_", " ")], ["Region", v.region], ["First admin", `${v.adminName} (${v.adminEmail})`]] as const).map(([k, val]) => <div key={k}><dt className="text-xs text-dim">{k}</dt><dd className="capitalize">{val}</dd></div>)}<FieldError>{errors.adminEmail?.message}</FieldError></dl>}
          <div className="flex justify-between pt-1"><Button type="button" variant="ghost" onClick={() => (step === 0 ? router.push("/admin/clients") : setStep(step - 1))}>{step === 0 ? "Cancel" : "Back"}</Button>
            {step < 3 ? <Button type="button" variant="primary" onClick={next}>Continue</Button> : <Button type="submit" variant="primary" loading={busy}>Create client</Button>}</div>
        </form>
      </Card>
      <p className="mt-3 text-xs text-dim">New clients start in onboarding with no data. <Link href="/admin/clients" className="text-accent underline underline-offset-2">Back to clients</Link></p>
    </>
  );
}
