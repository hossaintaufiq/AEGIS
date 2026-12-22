"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { can, ROLE_LABEL, ROLE_PERMISSIONS, ROLE_SUMMARY } from "@/domain/permissions";
import type { Role } from "@/domain/schemas";
import { useAction, useService } from "@/hooks/use-service";
import { useTenantCtx } from "@/hooks/use-session";
import { teamService } from "@/services/workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, CardHeader, FieldError, Input, Label, Select } from "@/components/ui/primitives";
import { Switch } from "@/components/ui/switch";
import { DataTable, ErrorPanel, PageHeader, TableSkeleton } from "@/components/shared/common";
import { fmtAgo } from "@/lib/format";
import { useApp } from "@/stores/app-store";

const ROLES: Role[] = ["client_admin", "analyst", "approver", "auditor"];
const schema = z.object({ name: z.string().min(2, "Enter a name."), email: z.string().email("Enter a valid email."), role: z.enum(["client_admin", "analyst", "approver", "auditor"]) });
type Form = z.infer<typeof schema>;

export function TeamView() {
  const ctx = useTenantCtx()!;
  const clock = useApp((s) => s.clock);
  const { data, error, reload } = useService(() => teamService.list(ctx), [ctx.tenantId]);
  const { run, busy } = useAction();
  const [invite, setInvite] = useState(false);
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { role: "analyst" } });
  const manage = can(ctx.role, "team.manage") && !ctx.supportSessionId;
  const submit = async (v: Form) => { const r = await run(() => teamService.invite(ctx, v), `Invited ${v.name}.`); if (r.ok) { setInvite(false); reset(); } else setError("email", { message: r.error.message }); };
  return (
    <>
      <PageHeader title="Team" description="Who can do what in your organization. Roles are fixed sets of permissions, so there are no surprises." actions={manage ? <Button variant="primary" onClick={() => setInvite(true)}><UserPlus className="size-4" aria-hidden />Invite person</Button> : undefined} />
      <Card>
        {error && !data ? <div className="p-4"><ErrorPanel error={error} onRetry={reload} /></div> : !data ? <TableSkeleton /> : (
          <DataTable caption="Team members" rows={data} rowKey={(r) => r.id} columns={[
            { key: "n", header: "Person", cell: (r) => <div><p className="font-medium">{r.name}{r.id === ctx.userId && <span className="ml-1.5 text-xs text-dim">(you)</span>}</p><p className="text-xs text-dim">{r.email}</p></div> },
            { key: "r", header: "Role", cell: (r) => manage && r.id !== ctx.userId ? <Select aria-label={`Role for ${r.name}`} className="h-8 w-44 text-xs" value={r.role} disabled={busy} onChange={(e) => run(() => teamService.setRole(ctx, r.id, e.target.value as Role), "Role updated.")}>{ROLES.map((x) => <option key={x} value={x}>{ROLE_LABEL[x]}</option>)}</Select> : <Badge tone="accent">{ROLE_LABEL[r.role]}</Badge> },
            { key: "m", header: "MFA", cell: (r) => <Badge tone={r.mfa ? "ok" : "warn"}>{r.mfa ? "On" : "Off"}</Badge> },
            { key: "l", header: "Last sign-in", className: "text-muted", cell: (r) => (r.lastLoginAt ? fmtAgo(r.lastLoginAt, clock) : "Never") },
            { key: "a", header: "Active", cell: (r) => <Switch checked={r.active} disabled={!manage || r.id === ctx.userId || busy} aria-label={`${r.name} active`} onCheckedChange={(v) => run(() => teamService.setActive(ctx, r.id, v), v ? "Reactivated." : "Deactivated.")} /> },
          ]} />)}
      </Card>
      <Card className="mt-4"><CardHeader title="What each role can do" /><div className="grid gap-px bg-line sm:grid-cols-2">{ROLES.map((r) => <div key={r} className="bg-surface p-4"><p className="font-medium">{ROLE_LABEL[r]}</p><p className="mt-1 text-sm text-muted">{ROLE_SUMMARY[r]}</p><p className="mt-2 text-xs text-dim">{ROLE_PERMISSIONS[r].size} permissions</p></div>)}</div></Card>
      <Dialog open={invite} onOpenChange={setInvite}>
        <DialogContent title="Invite a person" description="They get an email with a link. In the demo nothing is sent.">
          <form onSubmit={handleSubmit(submit)} className="space-y-3" noValidate>
            <div><Label htmlFor="iname">Name</Label><Input id="iname" {...register("name")} aria-invalid={!!errors.name} /><FieldError>{errors.name?.message}</FieldError></div>
            <div><Label htmlFor="iemail">Work email</Label><Input id="iemail" type="email" {...register("email")} aria-invalid={!!errors.email} /><FieldError>{errors.email?.message}</FieldError></div>
            <div><Label htmlFor="irole">Role</Label><Select id="irole" {...register("role")}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></div>
            <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="ghost" onClick={() => setInvite(false)}>Cancel</Button><Button type="submit" variant="primary" loading={busy}>Send invite</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
