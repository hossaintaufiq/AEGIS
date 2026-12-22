"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Cloud, KeyRound, Plug, PlugZap, Plus, ScrollText, ShieldCheck } from "lucide-react";
import { can } from "@/domain/permissions";
import type { IntegrationKind } from "@/domain/schemas";
import { ACTION_LABEL } from "@/domain/policy";
import { useAction, useService } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { integrationService } from "@/services/workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, CardHeader, FieldError, Input, Label } from "@/components/ui/primitives";
import { Switch } from "@/components/ui/switch";
import { BarsChart } from "@/components/charts/charts";
import { EmptyState, ErrorPanel, PageHeader, TableSkeleton } from "@/components/shared/common";
import { fmtAgo, fmtDateTime } from "@/lib/format";
import { useApp } from "@/stores/app-store";

const STATUS_TONE = { connected: "ok", degraded: "warn", pending: "info", disconnected: "neutral" } as const;

interface WizardKind { id: string; title: string; icon: typeof Cloud; blurb: string; kinds: { kind: IntegrationKind; label: string }[]; data: string[]; perms: string[]; secretLabel: string }
const WIZARDS: WizardKind[] = [
  { id: "cloud", title: "Cloud account", icon: Cloud, blurb: "Read-only access to see assets, configuration and audit logs.", kinds: [{ kind: "aws", label: "Amazon Web Services" }, { kind: "azure", label: "Microsoft Azure" }, { kind: "gcp", label: "Google Cloud" }], data: ["Audit logs", "Asset inventory", "Network configuration"], perms: ["SecurityAudit (read-only)", "ViewOnlyAccess"], secretLabel: "Read-only role identifier" },
  { id: "idp", title: "Identity provider", icon: KeyRound, blurb: "Sign-in and account events, to spot takeovers and risky grants.", kinds: [{ kind: "okta", label: "Okta" }, { kind: "entra", label: "Microsoft Entra" }, { kind: "auth0", label: "Auth0" }], data: ["Sign-in events", "Role changes", "Account changes"], perms: ["Read system log", "Read users and groups"], secretLabel: "Read-only API token label" },
  { id: "logs", title: "Logs and SDK", icon: ScrollText, blurb: "Ship application logs or add the SDK with an ingestion key.", kinds: [{ kind: "log_shipper", label: "Log shipper" }, { kind: "sdk", label: "AEGIS SDK" }, { kind: "webhook", label: "Webhook" }], data: ["Application logs", "Authentication events", "Transaction events"], perms: ["Write-only ingestion key"], secretLabel: "Ingestion endpoint" },
  { id: "tools", title: "Security tools and SIEM", icon: ShieldCheck, blurb: "Pull alerts and findings from tools you already run.", kinds: [{ kind: "splunk", label: "Splunk" }, { kind: "cloudflare", label: "Cloudflare" }, { kind: "github", label: "GitHub" }], data: ["Alerts", "Findings", "Audit trail"], perms: ["Read alerts and findings"], secretLabel: "Read-only token label" },
];

export function IntegrationsView({ slug }: { slug: string }) {
  const ctx = useTenantCtx()!;
  const clock = useApp((s) => s.clock);
  const { data, error, reload } = useService(() => integrationService.list(ctx), [ctx.tenantId]);
  const [wiz, setWiz] = useState<WizardKind | null>(null);
  const canManage = can(ctx.role, "integration.manage") && !ctx.supportSessionId;
  return (
    <>
      <PageHeader title="Integrations" description="Where AEGIS gets its data. Everything starts read-only. Permission to take action is a separate switch, off by default." />
      {canManage && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {WIZARDS.map((w) => <button key={w.id} onClick={() => setWiz(w)} className="rounded-xl border border-line bg-surface p-4 text-left transition-colors hover:border-accent"><w.icon className="size-5 text-accent" aria-hidden /><p className="mt-2 flex items-center gap-1.5 text-sm font-semibold">{w.title}<Plus className="size-3.5 text-dim" aria-hidden /></p><p className="mt-1 text-xs text-muted">{w.blurb}</p></button>)}
        </div>
      )}
      {error && !data ? <ErrorPanel error={error} onRetry={reload} /> : !data ? <TableSkeleton /> : data.length === 0 ? <EmptyState icon={Plug} title="Nothing connected yet" body="Choose a source above to start. It takes a few minutes and stays read-only." /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.map((i) => (
            <Card key={i.id} className="p-4">
              <div className="flex items-start justify-between gap-2"><div><Link href={`/t/${slug}/integrations/${i.id}`} className="font-semibold hover:underline">{i.name}</Link><p className="text-xs capitalize text-dim">{i.kind.replace("_", " ")}</p></div><Badge tone={STATUS_TONE[i.status]} dot>{i.status}</Badge></div>
              <p className="mt-2 text-xs text-muted">{i.dataTypes.join(", ") || "No data types"}</p>
              <p className="mt-1 text-xs text-dim">Last event {i.lastEventAt ? fmtAgo(i.lastEventAt, clock) : "never"}</p>
              {i.errors[0] && <p className="mt-2 rounded-md bg-warn-soft px-2 py-1 text-xs text-warn">{i.errors[0].message}</p>}
            </Card>
          ))}
        </div>
      )}
      <Wizard wiz={wiz} onClose={() => setWiz(null)} />
    </>
  );
}

function Wizard({ wiz, onClose }: { wiz: WizardKind | null; onClose: () => void }) {
  const ctx = useTenantCtx()!;
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<IntegrationKind | "">("");
  const [secret, setSecret] = useState("");
  const [data, setData] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [tested, setTested] = useState(false);
  const { run, busy } = useAction();
  const reset = () => { setStep(0); setKind(""); setSecret(""); setData([]); setErr(""); setTested(false); };
  const close = () => { reset(); onClose(); };
  if (!wiz) return null;
  const label = wiz.kinds.find((k) => k.kind === kind)?.label ?? "";
  const next = () => {
    if (step === 0 && !kind) return setErr("Choose a provider.");
    if (step === 1 && secret.trim().length < 3) return setErr(`Enter a ${wiz.secretLabel.toLowerCase()}. In this demo any placeholder works.`);
    if (step === 2 && data.length === 0) return setErr("Choose at least one data type.");
    setErr(""); setStep(step + 1);
  };
  const test = async () => { setTested(false); await new Promise((r) => setTimeout(r, 700)); setTested(true); };
  const finish = async () => { const r = await run(() => integrationService.connect(ctx, { kind: kind as IntegrationKind, name: label, dataTypes: data, permissions: wiz.perms }), `${label} connected. Read-only.`); if (r.ok) close(); };
  const steps = ["Provider", "Access", "Data", "Test", "Review"];
  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent title={`Connect: ${wiz.title}`} description="Simulated. No credentials are sent anywhere.">
        <ol className="mb-4 flex gap-1 text-[11px]" aria-label="Steps">{steps.map((s, i) => <li key={s} aria-current={i === step ? "step" : undefined} className={`flex-1 rounded px-1 py-1 text-center ${i === step ? "bg-accent text-accent-fg" : i < step ? "bg-ok-soft text-ok" : "bg-raised text-dim"}`}>{s}</li>)}</ol>
        <div className="min-h-40 space-y-3">
          {step === 0 && <fieldset><legend className="mb-2 text-sm font-medium">Which provider?</legend>{wiz.kinds.map((k) => <label key={k.kind} className="mb-1.5 flex cursor-pointer items-center gap-2 rounded-lg border border-line p-3 text-sm hover:bg-raised"><input type="radio" name="prov" checked={kind === k.kind} onChange={() => setKind(k.kind)} />{k.label}</label>)}</fieldset>}
          {step === 1 && <div><p className="mb-2 text-sm text-muted">AEGIS asks for read access only: {wiz.perms.join(", ")}.</p><Label htmlFor="secret">{wiz.secretLabel}</Label><Input id="secret" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="placeholder-value" /></div>}
          {step === 2 && <fieldset><legend className="mb-2 text-sm font-medium">What should AEGIS read?</legend>{wiz.data.map((d) => <label key={d} className="mb-1.5 flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={data.includes(d)} onChange={() => setData(data.includes(d) ? data.filter((x) => x !== d) : [...data, d])} />{d}</label>)}</fieldset>}
          {step === 3 && <div className="space-y-3 text-sm"><p className="text-muted">Run a connection test. In the demo it always passes.</p><Button variant="outline" onClick={test}>Run test</Button>{tested && <p role="status" className="flex items-center gap-2 text-ok"><CheckCircle2 className="size-4" aria-hidden />Connected. Read access confirmed. Write access: none.</p>}</div>}
          {step === 4 && <dl className="space-y-2 text-sm"><div><dt className="text-xs text-dim">Provider</dt><dd>{label}</dd></div><div><dt className="text-xs text-dim">Reads</dt><dd>{data.join(", ")}</dd></div><div><dt className="text-xs text-dim">Permissions</dt><dd>{wiz.perms.join(", ")}</dd></div><p className="rounded-lg bg-raised p-3 text-xs text-muted">Action permissions are off. You can switch them on later, one at a time, from the integration page.</p></dl>}
          <FieldError>{err}</FieldError>
        </div>
        <div className="mt-4 flex justify-between"><Button variant="ghost" onClick={step === 0 ? close : () => setStep(step - 1)}>{step === 0 ? "Cancel" : "Back"}</Button>
          {step < 4 ? <Button variant="primary" onClick={next} disabled={step === 3 && !tested}>Continue</Button> : <Button variant="primary" loading={busy} onClick={finish}>Connect</Button>}</div>
      </DialogContent>
    </Dialog>
  );
}

const ACTION_PERMS = ["revoke_session", "disable_account", "block_ip", "close_port"] as const;

export function IntegrationDetailView({ slug, id }: { slug: string; id: string }) {
  const ctx = useTenantCtx()!;
  const clock = useApp((s) => s.clock);
  const { data, error, reload } = useService(() => integrationService.get(ctx, id), [ctx.tenantId, id]);
  const { run, busy } = useAction();
  const [confirm, setConfirm] = useState(false);
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <TableSkeleton rows={4} />;
  const canManage = can(ctx.role, "integration.manage") && !ctx.supportSessionId;
  return (
    <>
      <PageHeader back={{ href: `/t/${slug}/integrations`, label: "All integrations" }} title={data.name} description={<span className="flex items-center gap-2"><Badge tone={STATUS_TONE[data.status]} dot>{data.status}</Badge><span>Last event {data.lastEventAt ? fmtAgo(data.lastEventAt, clock) : "never"}</span></span>}
        actions={canManage && data.status !== "disconnected" ? <Button variant="danger" onClick={() => setConfirm(true)}><PlugZap className="size-4" aria-hidden />Disconnect</Button> : undefined} />
      {data.errors.length > 0 && <Card className="mb-4 border-warn/40"><CardHeader title="Problems" /><ul className="divide-y divide-line">{data.errors.map((e, i) => <li key={i} className="px-4 py-2.5 text-sm"><span className="text-xs text-dim">{fmtDateTime(e.at)}</span><p className="text-warn">{e.message}</p></li>)}</ul></Card>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="Events per day, last 14 days" /><div className="p-4"><BarsChart data={data.volume.map((v, i) => ({ day: `D${i + 1}`, count: v }))} xKey="day" yKey="count" label="Bar chart of events received per day over 14 days" height={180} /></div></Card>
        <Card><CardHeader title="What it can read" /><div className="space-y-3 p-4 text-sm"><div><p className="text-xs text-dim">Data</p><p>{data.dataTypes.join(", ") || "None"}</p></div><div><p className="text-xs text-dim">Permissions</p><p>{data.permissions.join(", ") || "None"}</p></div></div></Card>
      </div>
      <Card className="mt-4">
        <CardHeader title="Allow AEGIS to take action here" description="Separate from read access and off by default. Every action still follows your approval policy." />
        <ul className="divide-y divide-line">{ACTION_PERMS.map((a) => (
          <li key={a} className="flex items-center justify-between gap-3 px-4 py-3 text-sm"><div><p className="font-medium">{ACTION_LABEL[a]}</p><p className="text-xs text-dim">{data.actionPerms[a] ? "Enabled. Still needs approval where policy says so." : "Off"}</p></div>
            <Switch checked={!!data.actionPerms[a]} disabled={!canManage || busy || data.status === "disconnected"} aria-label={`Allow ${ACTION_LABEL[a]}`} onCheckedChange={(v) => run(() => integrationService.setActionPerm(ctx, data.id, a, v), v ? "Enabled." : "Disabled.")} /></li>))}</ul>
      </Card>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent title={`Disconnect ${data.name}?`} description="AEGIS stops reading from it and all action permissions switch off. You can reconnect later.">
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button><Button variant="danger" loading={busy} onClick={async () => { const r = await run(() => integrationService.disconnect(ctx, data.id), "Disconnected."); if (r.ok) setConfirm(false); }}>Disconnect</Button></div>
        </DialogContent>
      </Dialog>
    </>
  );
}
