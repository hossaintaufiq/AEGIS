"use client";

import { useState } from "react";
import { Copy, KeyRound, Trash2 } from "lucide-react";
import { can } from "@/domain/permissions";
import { useAction, useService } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { settingsService } from "@/services/workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, CardHeader, FieldError, Input, Label, Select } from "@/components/ui/primitives";
import { Switch } from "@/components/ui/switch";
import { ErrorPanel, Meter, PageHeader, TableSkeleton } from "@/components/shared/common";
import { fmtDate } from "@/lib/format";
import { fmtNumber } from "@/lib/utils";
import { useApp } from "@/stores/app-store";

const PREFS: Record<string, string> = { email_critical: "Email me about critical incidents", email_approvals: "Email me when an approval is waiting", chat_channel: "Post to the team chat channel", weekly_digest: "Send a weekly digest" };

export function SettingsView() {
  const ctx = useTenantCtx()!;
  const push = useApp((s) => s.pushToast);
  const { data, error, reload } = useService(() => settingsService.get(ctx), [ctx.tenantId]);
  const { run, busy } = useAction();
  const [name, setName] = useState<string | null>(null);
  const [keyName, setKeyName] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [hook, setHook] = useState("");
  const [hookErr, setHookErr] = useState("");
  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (!data) return <TableSkeleton rows={6} />;
  const { tenant, plan, usage } = data;
  const edit = can(ctx.role, "settings.edit") && !ctx.supportSessionId;
  const limit = (used: number, max: number) => (max > 0 ? Math.min(100, (used / max) * 100) : 0);
  return (
    <>
      <PageHeader title="Settings" description="Organization details, plan usage, API keys, notifications and security." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="Organization" /><div className="space-y-3 p-4">
          <div><Label htmlFor="org">Name</Label><Input id="org" value={name ?? tenant.name} disabled={!edit} onChange={(e) => setName(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="ret">Data retention</Label><Select id="ret" disabled={!edit} value={tenant.retentionDays} onChange={(e) => run(() => settingsService.update(ctx, { retentionDays: Number(e.target.value) }), "Retention updated.")}>{[30, 90, 180, 365].map((d) => <option key={d} value={d}>{d} days</option>)}</Select></div>
            <div><Label htmlFor="res">Data residency</Label><Select id="res" disabled={!edit} value={tenant.residency} onChange={(e) => run(() => settingsService.update(ctx, { residency: e.target.value }), "Residency updated.")}>{["eu-west", "uk-south", "us-east", "ap-south"].map((r) => <option key={r} value={r}>{r}</option>)}</Select></div></div>
          <div className="flex items-center justify-between rounded-lg bg-raised p-3 text-sm"><div><p className="font-medium">Single sign-on</p><p className="text-xs text-muted">Require your identity provider to sign in.</p></div><Switch checked={tenant.ssoEnabled} disabled={!edit} aria-label="Single sign-on" onCheckedChange={(v) => run(() => settingsService.update(ctx, { ssoEnabled: v }), v ? "SSO required." : "SSO optional.")} /></div>
          {edit && name !== null && name !== tenant.name && <Button variant="primary" size="sm" loading={busy} onClick={async () => { const r = await run(() => settingsService.update(ctx, { name: name! }), "Saved."); if (r.ok) setName(null); }}>Save name</Button>}
        </div></Card>

        <Card><CardHeader title="Plan and usage" description={`${plan.name} plan, ${tenant.deployment.replace("_", " ")}`} />
          <div className="space-y-3 p-4 text-sm">{[["Events (30 days)", usage.events, plan.eventsPerMonth], ["Users", usage.users, plan.users], ["Integrations", usage.integrations, plan.integrations]].map(([l, u, m]) => (
            <div key={l as string}><div className="mb-1 flex justify-between"><span className="text-muted">{l}</span><span className="tabular">{fmtNumber(u as number)} of {fmtNumber(m as number)}</span></div><Meter label={l as string} value={limit(u as number, m as number)} tone={limit(u as number, m as number) > 85 ? "warn" : "accent"} /></div>))}
            <p className="text-xs text-dim">Renews {fmtDate(tenant.renewalAt)}. Billing is handled by AEGIS; this is a demo, so no payment is taken.</p></div></Card>

        <Card><CardHeader title="API keys" description="Ingestion keys can only send data in. They cannot read anything back." action={edit ? <Button size="sm" variant="outline" onClick={() => setKeyName("New key")}><KeyRound className="size-4" aria-hidden />Create key</Button> : undefined} />
          <ul className="divide-y divide-line">{data.apiKeys.map((k) => <li key={k.id} className="flex items-center gap-3 px-4 py-2.5 text-sm"><div className="min-w-0 flex-1"><p className="font-medium">{k.name}</p><p className="font-mono text-xs text-dim">{k.prefix}…  created {fmtDate(k.createdAt)}</p></div>{k.revoked ? <Badge>Revoked</Badge> : <><Badge tone="ok">Active</Badge>{edit && <Button size="icon" variant="ghost" aria-label={`Revoke ${k.name}`} onClick={() => run(() => settingsService.revokeApiKey(ctx, k.id), "Key revoked.")}><Trash2 className="size-4" /></Button>}</>}</li>)}</ul></Card>

        <Card><CardHeader title="Webhooks" description="Send events to your own systems." />
          <ul className="divide-y divide-line">{tenant.webhooks.map((w) => <li key={w.id} className="flex items-center gap-3 px-4 py-2.5 text-sm"><div className="min-w-0 flex-1"><p className="truncate font-mono text-xs">{w.url}</p><p className="text-xs text-dim">{w.events.join(", ")}</p></div>{edit && <Button size="icon" variant="ghost" aria-label={`Remove webhook ${w.url}`} onClick={() => run(() => settingsService.removeWebhook(ctx, w.id), "Webhook removed.")}><Trash2 className="size-4" /></Button>}</li>)}</ul>
          {edit && <form className="space-y-2 border-t border-line p-3" onSubmit={async (e) => { e.preventDefault(); setHookErr(""); const r = await run(() => settingsService.addWebhook(ctx, hook, ["incident.created"]), "Webhook added."); if (r.ok) setHook(""); else setHookErr(r.error.message); }}><Label htmlFor="hook" className="sr-only">Webhook URL</Label><Input id="hook" placeholder="https://hooks.yourcompany.example/aegis" value={hook} onChange={(e) => setHook(e.target.value)} aria-invalid={!!hookErr} /><FieldError>{hookErr}</FieldError><Button type="submit" size="sm" variant="outline" disabled={!hook}>Add webhook</Button></form>}</Card>

        <Card className="lg:col-span-2"><CardHeader title="Notifications" /><ul className="divide-y divide-line">{Object.entries(PREFS).map(([k, l]) => <li key={k} className="flex items-center justify-between px-4 py-3 text-sm"><span>{l}</span><Switch checked={!!tenant.notificationPrefs[k]} disabled={!edit} aria-label={l} onCheckedChange={(v) => run(() => settingsService.update(ctx, { notificationPrefs: { [k]: v } }), "Saved.")} /></li>)}</ul></Card>
      </div>

      <Dialog open={keyName !== "" && secret === null} onOpenChange={(o) => !o && setKeyName("")}>
        <DialogContent title="Create an ingestion key" description="You will see the full key once. Store it somewhere safe.">
          <div className="space-y-3"><div><Label htmlFor="kn">Name</Label><Input id="kn" value={keyName} onChange={(e) => setKeyName(e.target.value)} /></div><div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setKeyName("")}>Cancel</Button><Button variant="primary" loading={busy} onClick={async () => { const r = await run(() => settingsService.createApiKey(ctx, keyName)); if (r.ok) setSecret(r.value.secret); }}>Create</Button></div></div>
        </DialogContent>
      </Dialog>
      <Dialog open={secret !== null} onOpenChange={(o) => { if (!o) { setSecret(null); setKeyName(""); } }}>
        <DialogContent title="Copy your key now" description="This is the only time it is shown. It is a demo placeholder, not a working credential.">
          <div className="space-y-3"><code className="block break-all rounded-lg border border-line bg-bg p-3 font-mono text-xs">{secret}</code>
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => { navigator.clipboard?.writeText(secret ?? ""); push("Copied."); }}><Copy className="size-4" aria-hidden />Copy</Button><Button variant="primary" onClick={() => { setSecret(null); setKeyName(""); }}>Done</Button></div></div>
        </DialogContent>
      </Dialog>
    </>
  );
}
