"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ROLE_LABEL, ROLE_SUMMARY } from "@/domain/permissions";
import { useAction, useService } from "@/hooks/use-service";
import { useAdminCtx } from "@/hooks/use-session";
import { adminService } from "@/services/admin";
import { useApp } from "@/stores/app-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, CardHeader, FieldError, Input, Label, Select } from "@/components/ui/primitives";
import { Switch } from "@/components/ui/switch";
import { DataTable, ErrorPanel, PageHeader, TableSkeleton } from "@/components/shared/common";
import { fmtAgo } from "@/lib/format";

const schema = z.object({ name: z.string().min(2, "Enter a name."), email: z.string().email("Enter a valid email."), role: z.enum(["super_admin", "platform_support"]) });
type Form = z.infer<typeof schema>;

export function StaffView() {
  const ctx = useAdminCtx()!;
  const clock = useApp((s) => s.clock);
  const { data, error, reload } = useService(() => adminService.staff(ctx), [ctx.userId]);
  const { run, busy } = useAction();
  const [open, setOpen] = useState(false);
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { role: "platform_support" } });
  const submit = async (v: Form) => { const r = await run(() => adminService.inviteStaff(ctx, v), `Invited ${v.name}.`); if (r.ok) { setOpen(false); reset(); } else setError("email", { message: r.error.message }); };
  return (
    <>
      <PageHeader title="Platform team" description="AEGIS staff with access to this portal." actions={<Button variant="primary" onClick={() => setOpen(true)}><UserPlus className="size-4" aria-hidden />Invite staff</Button>} />
      <Card>{error && !data ? <div className="p-4"><ErrorPanel error={error} onRetry={reload} /></div> : !data ? <TableSkeleton rows={4} /> : (
        <DataTable caption="Platform staff" rows={data} rowKey={(r) => r.id} columns={[
          { key: "n", header: "Person", cell: (r) => <div><p className="font-medium">{r.name}{r.id === ctx.userId && <span className="ml-1.5 text-xs text-dim">(you)</span>}</p><p className="text-xs text-dim">{r.email}</p></div> },
          { key: "r", header: "Role", cell: (r) => <Badge tone="info">{ROLE_LABEL[r.role]}</Badge> },
          { key: "m", header: "MFA", cell: (r) => <Badge tone={r.mfa ? "ok" : "warn"}>{r.mfa ? "On" : "Off"}</Badge> },
          { key: "l", header: "Last sign-in", className: "text-muted", cell: (r) => (r.lastLoginAt ? fmtAgo(r.lastLoginAt, clock) : "Never") },
          { key: "a", header: "Active", cell: (r) => <Switch checked={r.active} disabled={r.id === ctx.userId || busy} aria-label={`${r.name} active`} onCheckedChange={(v) => run(() => adminService.setStaffActive(ctx, r.id, v), v ? "Reactivated." : "Deactivated.")} /> },
        ]} />)}</Card>
      <Card className="mt-4"><CardHeader title="Staff roles" /><div className="grid gap-px bg-line sm:grid-cols-2">{(["super_admin", "platform_support"] as const).map((r) => <div key={r} className="bg-surface p-4"><p className="font-medium">{ROLE_LABEL[r]}</p><p className="mt-1 text-sm text-muted">{ROLE_SUMMARY[r]}</p></div>)}</div></Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Invite staff" description="Staff use an @aegis.example address and must enable MFA at first sign-in.">
          <form onSubmit={handleSubmit(submit)} className="space-y-3" noValidate>
            <div><Label htmlFor="sn">Name</Label><Input id="sn" {...register("name")} aria-invalid={!!errors.name} /><FieldError>{errors.name?.message}</FieldError></div>
            <div><Label htmlFor="se">Email</Label><Input id="se" type="email" {...register("email")} aria-invalid={!!errors.email} /><FieldError>{errors.email?.message}</FieldError></div>
            <div><Label htmlFor="sr">Role</Label><Select id="sr" {...register("role")}><option value="platform_support">Platform Support</option><option value="super_admin">Super Admin</option></Select></div>
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" variant="primary" loading={busy}>Send invite</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function PlatformSettingsView() {
  const ctx = useAdminCtx()!;
  const s = useApp((x) => x.platform);
  const { run } = useAction();
  const row = (title: string, body: string, control: React.ReactNode) => <li className="flex items-center justify-between gap-4 px-4 py-3 text-sm"><div><p className="font-medium">{title}</p><p className="text-xs text-muted">{body}</p></div>{control}</li>;
  return (
    <>
      <PageHeader title="Platform settings" description="Security defaults for the whole platform. Every change is written to the platform audit log." />
      <Card><ul className="divide-y divide-line">
        {row("Require MFA for staff", "Staff must verify a second factor at sign-in.", <Switch checked={s.requireMfa} aria-label="Require MFA for staff" onCheckedChange={(v) => run(() => adminService.updateSettings(ctx, { requireMfa: v }), "Saved.")} />)}
        {row("Require a reason for support sessions", "Shown to the client in their audit log.", <Switch checked={s.reasonRequired} aria-label="Require a reason" onCheckedChange={(v) => run(() => adminService.updateSettings(ctx, { reasonRequired: v }), "Saved.")} />)}
        {row("Longest support session", "No session can be set longer than this.", <Select aria-label="Longest support session" className="w-32" value={s.maxSupportMinutes} onChange={(e) => run(() => adminService.updateSettings(ctx, { maxSupportMinutes: Number(e.target.value) as 15 | 30 | 60 }), "Saved.")}>{[15, 30, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}</Select>)}
        {row("Staff session timeout", "Idle staff are signed out after this long.", <Select aria-label="Session timeout" className="w-32" value={s.sessionTimeoutMin} onChange={(e) => run(() => adminService.updateSettings(ctx, { sessionTimeoutMin: Number(e.target.value) }), "Saved.")}>{[15, 30, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}</Select>)}
      </ul></Card>
      <p className="mt-3 text-xs text-dim">In the demo these settings are stored in your browser and applied where relevant (for example, the support-session duration choices).</p>
    </>
  );
}
