"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Eye, EyeOff, KeyRound, ScrollText, ShieldCheck, UserCheck } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { DEMO_PASSWORD, demoAccounts, type DemoAccount } from "@/data";
import { landingPath } from "@/domain/permissions";
import { ROLE_LABEL } from "@/domain/permissions";
import { authService } from "@/services/auth";
import { useApp } from "@/stores/app-store";
import { DemoLabel, Logo } from "@/components/layout/shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/primitives";
import { BRAND } from "@/config/brand";
import { PerimeterArt } from "./perimeter-art";

const PROMISES = [
  { Icon: UserCheck, title: "People approve", text: "High-impact actions wait for a named approver." },
  { Icon: ScrollText, title: "Everything is recorded", text: "Actions by agents and people land in the audit log." },
  { Icon: ShieldCheck, title: "Clients stay separate", text: "Each organization sees only its own workspace." },
];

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
  const [reveal, setReveal] = useState(false);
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
    <div className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <aside className="login-hero relative order-last overflow-hidden lg:order-first lg:sticky lg:top-0 lg:h-screen">
        <div className="login-grid absolute inset-0" aria-hidden />
        <div className="relative flex h-full flex-col gap-8 px-6 py-10 sm:px-12">
          <Logo />
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <PerimeterArt className="aspect-square h-auto w-full max-w-md lg:h-full lg:max-w-full" />
          </div>
          <div className="mx-auto w-full max-w-2xl space-y-6">
            <div>
              <p className="text-3xl font-semibold leading-tight tracking-tight xl:text-4xl">Threats stop at the shield.<br />People stay in command.</p>
              <p className="mt-3 text-base text-muted">{BRAND.tagline}</p>
            </div>
            <ul className="grid gap-4 border-t border-line pt-5 sm:grid-cols-3">
              {PROMISES.map(({ Icon, title, text }) => (
                <li key={title}>
                  <Icon className="size-5 text-accent" aria-hidden />
                  <p className="mt-2 text-sm font-medium">{title}</p>
                  <p className="mt-0.5 text-xs text-muted">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>

      <div id="main" className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-md space-y-7">
          <div className="space-y-4">
            <DemoLabel />
            <div>
              <h1 className="text-3xl font-semibold tracking-tight">Sign in to {BRAND.name}</h1>
              <p className="mt-2 text-sm text-muted">{BRAND.product}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-6 shadow-2xl shadow-black/20">
            {pendingMfa ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2"><KeyRound className="size-4 text-accent" aria-hidden /><h2 className="font-semibold">Two-step verification</h2></div>
                <p className="text-sm text-muted">Enter any 6 digits. This is a simulated authenticator, so every code is accepted.</p>
                <div><Label htmlFor="mfa">6-digit code</Label>
                  <Input id="mfa" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} autoFocus onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} onKeyDown={(e) => e.key === "Enter" && verify()} className="tabular h-12 text-center text-lg tracking-[0.6em]" /></div>
                {error && <FieldError>{error}</FieldError>}
                <div className="flex gap-2"><Button variant="primary" size="lg" className="flex-1" onClick={verify} loading={busy}>Verify and continue</Button><Button variant="ghost" size="lg" onClick={() => { setPending(null); setCode(""); }}>Back</Button></div>
              </div>
            ) : (
              <>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                  <div><Label htmlFor="email">Work email</Label><Input id="email" type="email" autoComplete="username" className="h-11" {...register("email")} aria-invalid={!!errors.email} /><FieldError>{errors.email?.message}</FieldError></div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between"><Label htmlFor="password" className="mb-0">Password</Label><Link href="/forgot-password" className="text-xs text-accent hover:underline">Forgot password?</Link></div>
                    <div className="relative">
                      <Input id="password" type={reveal ? "text" : "password"} autoComplete="current-password" className="h-11 pr-11" {...register("password")} aria-invalid={!!errors.password} />
                      <button type="button" onClick={() => setReveal((r) => !r)} aria-label="Show password" aria-pressed={reveal} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-dim hover:text-fg">
                        {reveal ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                      </button>
                    </div>
                    <FieldError>{errors.password?.message}</FieldError>
                  </div>
                  {error && <p role="alert" className="rounded-md border border-crit/40 bg-crit-soft px-3 py-2 text-sm text-crit">{error}</p>}
                  <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>Sign in</Button>
                </form>
                <p className="mt-4 text-center text-xs text-dim">All demo accounts use the password <code className="rounded bg-raised px-1 font-mono text-fg">{DEMO_PASSWORD}</code></p>
              </>
            )}
          </div>

          <section aria-labelledby="demo-accounts">
            <h2 id="demo-accounts" className="text-base font-semibold">Demo accounts</h2>
            <p className="mt-1 text-sm text-muted">Pick a role to fill the form, or use simulated single sign-on to skip the password and code. Every person and organization here is fictional.</p>
            <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {accounts.map((a) => (
                <li key={a.email} className="p-4 transition-colors hover:bg-raised">
                  <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{a.label}</span><Badge tone={a.portal === "Admin portal" ? "info" : "accent"}>{a.portal}</Badge></div>
                  <p className="mt-1 text-sm text-muted">{a.note}</p>
                  <p className="mt-1 text-xs text-muted">{a.name}, {ROLE_LABEL[a.role]}<span className="block break-all font-mono">{a.email}</span></p>
                  <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => fill(a)}>Use this account</Button><Button size="sm" variant="ghost" onClick={() => sso(a)} disabled={busy}>Sign in with SSO</Button></div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
