"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { KeyRound, ShieldCheck, UserRound } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { DEMO_PASSWORD, demoAccounts, type DemoAccount } from "@/data";
import { landingPath } from "@/domain/permissions";
import { ROLE_LABEL } from "@/domain/permissions";
import { authService } from "@/services/auth";
import { useApp } from "@/stores/app-store";
import { DemoLabel, Logo } from "@/components/layout/shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, FieldError, Input, Label } from "@/components/ui/primitives";
import { BRAND } from "@/config/brand";

const schema = z.object({ email: z.string().min(1, "Enter your email.").email("Enter a valid email address."), password: z.string().min(1, "Enter your password.") });
type Form = z.infer<typeof schema>;

export function LoginView() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const hydrated = useApp((s) => s.hydrated);
  const db = useApp((s) => s.db);
  const session = useApp((s) => s.session);
  const pendingMfa = useApp((s) => s.pendingMfaUserId);
  const setPending = useApp((s) => s.setPendingMfa);
  const accounts = useMemo(() => demoAccounts(db), [db]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const { register, handleSubmit, setValue, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  const go = (userId: string) => {
    const u = db.users.find((x) => x.id === userId)!;
    const slug = db.tenants.find((t) => t.id === u.tenantId)?.slug ?? null;
    router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : landingPath(u.role, slug));
  };

  useEffect(() => {
    if (hydrated && session) {
      const slug = db.tenants.find((t) => t.id === session.tenantId)?.slug ?? null;
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : landingPath(session.role, slug));
    }
  }, [hydrated, session, db.tenants, next, router]);

  const onSubmit = async (v: Form) => {
    setBusy(true); setError(null);
    try {
      const { userId } = await authService.checkCredentials(v.email, v.password);
      setPending(userId);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const verify = async () => {
    if (!pendingMfa) return;
    setBusy(true); setError(null);
    try { await authService.verifyMfa(pendingMfa, code); go(pendingMfa); setPending(null); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const sso = async (a: DemoAccount) => {
    setBusy(true); setError(null);
    try { const { userId } = await authService.ssoSignIn(a.email); authService.establish(userId); go(userId); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const fill = (a: DemoAccount) => { setValue("email", a.email, { shouldValidate: true }); setValue("password", DEMO_PASSWORD, { shouldValidate: true }); setError(null); setPending(null); };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col justify-center px-6 py-10 sm:px-14">
        <div className="mx-auto w-full max-w-sm space-y-6">
          <Logo />
          <DemoLabel />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{BRAND.product}</h1>
            <p className="mt-2 text-sm text-muted">{BRAND.tagline}</p>
          </div>

          {pendingMfa ? (
            <Card className="space-y-4 p-5">
              <div className="flex items-center gap-2"><KeyRound className="size-4 text-accent" aria-hidden /><h2 className="font-semibold">Two-step verification</h2></div>
              <p className="text-sm text-muted">Enter any 6 digits. This is a simulated authenticator, so every code is accepted.</p>
              <div><Label htmlFor="mfa">6-digit code</Label>
                <Input id="mfa" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} autoFocus onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} onKeyDown={(e) => e.key === "Enter" && verify()} className="tabular tracking-[0.4em]" /></div>
              {error && <FieldError>{error}</FieldError>}
              <div className="flex gap-2"><Button variant="primary" className="flex-1" onClick={verify} loading={busy}>Verify and continue</Button><Button variant="ghost" onClick={() => { setPending(null); setCode(""); }}>Back</Button></div>
            </Card>
          ) : (
            <Card className="p-5">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div><Label htmlFor="email">Work email</Label><Input id="email" type="email" autoComplete="username" {...register("email")} aria-invalid={!!errors.email} /><FieldError>{errors.email?.message}</FieldError></div>
                <div><div className="mb-1.5 flex items-center justify-between"><Label htmlFor="password" className="mb-0">Password</Label><Link href="/forgot-password" className="text-xs text-accent hover:underline">Forgot password?</Link></div>
                  <Input id="password" type="password" autoComplete="current-password" {...register("password")} aria-invalid={!!errors.password} /><FieldError>{errors.password?.message}</FieldError></div>
                {error && <p role="alert" className="rounded-md border border-crit/40 bg-crit-soft px-3 py-2 text-sm text-crit">{error}</p>}
                <Button type="submit" variant="primary" className="w-full" loading={busy}>Sign in</Button>
              </form>
              <p className="mt-4 text-center text-xs text-dim">All demo accounts use the password <code className="rounded bg-raised px-1 font-mono text-fg">{DEMO_PASSWORD}</code></p>
            </Card>
          )}
        </div>
      </div>

      <div className="border-l border-line bg-surface px-6 py-10 sm:px-14">
        <div className="mx-auto max-w-xl">
          <div className="flex items-center gap-2"><ShieldCheck className="size-5 text-accent" aria-hidden /><h2 className="text-lg font-semibold">Demo accounts</h2></div>
          <p className="mt-1 text-sm text-muted">Pick a role to fill the form, or use simulated single sign-on to skip the password and code. Every person and organization here is fictional.</p>
          <ul className="mt-5 space-y-2.5">
            {accounts.map((a) => (
              <li key={a.email} className="rounded-xl border border-line bg-bg p-3.5">
                <div className="flex flex-wrap items-center gap-2"><UserRound className="size-4 text-dim" aria-hidden /><span className="font-medium">{a.label}</span><Badge tone={a.portal === "Admin portal" ? "info" : "accent"}>{a.portal}</Badge></div>
                <p className="mt-1.5 text-sm text-muted">{a.note}</p>
                <p className="mt-1 text-xs text-dim">{a.name} · <span className="font-mono">{a.email}</span> · {ROLE_LABEL[a.role]}</p>
                <div className="mt-2.5 flex gap-2"><Button size="sm" variant="outline" onClick={() => fill(a)}>Use this account</Button><Button size="sm" variant="ghost" onClick={() => sso(a)} disabled={busy}>Sign in with SSO</Button></div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
