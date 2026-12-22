"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Bell, ChevronsUpDown, LogOut, Menu as MenuIcon, Moon, RotateCcw, Search, ShieldCheck, Sun, Timer, X, Play } from "lucide-react";
import { BRAND } from "@/config/brand";
import { ADMIN_NAV, CLIENT_NAV, type NavGroup } from "@/config/nav";
import { demoAccounts } from "@/data";
import { can, ROLE_LABEL } from "@/domain/permissions";
import { useSession, useTenantCtx } from "@/hooks/use-session";
import { useService } from "@/hooks/use-service";
import { authService } from "@/services/auth";
import { notificationService } from "@/services/workspace";
import { approvalService } from "@/services/approvals";
import { incidentService } from "@/services/incidents";
import { useApp } from "@/stores/app-store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogClose } from "@/components/ui/dialog";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/dropdown";
import { Kbd } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { fmtClock } from "@/lib/format";
import { SimRunner } from "@/features/simulation/sim-runner";

export function DemoLabel({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-warn/40 bg-warn-soft px-2.5 py-1 text-xs font-medium text-warn", className)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />{BRAND.demoLabel}
    </span>
  );
}

export function Logo({ sub }: { sub?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid size-8 place-items-center rounded-lg bg-accent text-accent-fg"><ShieldCheck className="size-4.5" aria-hidden /></div>
      <div className="leading-tight"><p className="text-sm font-semibold tracking-wide">{BRAND.name}</p>{sub && <p className="max-w-36 truncate text-[11px] text-muted">{sub}</p>}</div>
    </div>
  );
}

function Sidebar({ groups, slug, onNavigate }: { groups: NavGroup[]; slug: string | null; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { session } = useSession();
  const ctx = useTenantCtx();
  const pending = useService(() => (ctx && can(ctx.role, "incident.read") ? approvalService.queue(ctx) : Promise.resolve([])), [ctx?.tenantId, ctx?.role], !!ctx);
  const open = useService(() => (ctx && can(ctx.role, "incident.read") ? incidentService.list(ctx, { status: ["new", "triaging", "investigating", "awaiting_approval"], pageSize: 1 }) : Promise.resolve(null)), [ctx?.tenantId], !!ctx);
  const counts = { approvals: pending.data?.length ?? 0, incidents: open.data?.total ?? 0 };
  if (!session) return null;
  return (
    <nav aria-label="Main" className="scroll-thin flex-1 overflow-y-auto px-3 pb-4">
      {groups.map((g) => {
        const items = g.items.filter((i) => can(session.role, i.perm));
        if (!items.length) return null;
        return (
          <div key={g.label} className="mt-4 first:mt-0">
            <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-dim">{g.label}</p>
            <ul className="space-y-0.5">
              {items.map((i) => {
                const href = i.href.replace("{t}", slug ?? "");
                const root = href === "/admin" || href === `/t/${slug}`;
                const active = root ? pathname === href : pathname === href || pathname.startsWith(href + "/");
                const n = i.badge ? counts[i.badge] : 0;
                return (
                  <li key={i.href}>
                    <Link href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
                      className={cn("flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors", active ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-raised hover:text-fg")}>
                      <i.icon className="size-4 shrink-0" aria-hidden />
                      <span className="flex-1 truncate">{i.label}</span>
                      {n > 0 && <span className="tabular rounded-full bg-raised px-1.5 text-[11px] font-medium text-fg">{n}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function ThemeToggle() {
  const theme = useApp((s) => s.theme);
  const setTheme = useApp((s) => s.setTheme);
  return (
    <Button variant="ghost" size="icon" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}>
      {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}

function Notifications() {
  const ctx = useTenantCtx();
  const list = useService(() => (ctx ? notificationService.list(ctx) : Promise.resolve([])), [ctx?.tenantId, ctx?.userId], !!ctx);
  const router = useRouter();
  const unread = (list.data ?? []).filter((n) => !n.read).length;
  if (!ctx) return null;
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} className="relative">
          <Bell className="size-4" />{unread > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-crit" aria-hidden />}
        </Button>
      </MenuTrigger>
      <MenuContent className="w-80">
        <div className="flex items-center justify-between px-2.5 py-1.5"><span className="text-sm font-medium">Notifications</span>
          {unread > 0 && <button className="text-xs text-accent hover:underline" onClick={() => notificationService.markRead(ctx)}>Mark all read</button>}</div>
        <MenuSeparator />
        {(list.data ?? []).length === 0 && <p className="px-3 py-6 text-center text-sm text-muted">Nothing new.</p>}
        {(list.data ?? []).slice(0, 7).map((n) => (
          <MenuItem key={n.id} onSelect={() => { notificationService.markRead(ctx, n.id); if (n.href) router.push(n.href); }} className="flex-col items-start gap-0.5">
            <span className="flex w-full items-center gap-2 text-sm">{!n.read && <span className="size-1.5 rounded-full bg-accent" aria-label="Unread" />}<span className="font-medium">{n.title}</span></span>
            <span className="text-xs text-muted">{n.body}</span>
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

function ResetButton() {
  const reset = useApp((s) => s.resetAll);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <MenuItem onSelect={(e) => { e.preventDefault(); setOpen(true); }}><RotateCcw className="size-4" aria-hidden />Reset demo</MenuItem>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Reset the demo?" description="This restores every client, incident and approval to its starting state and signs you out. Nothing outside this browser is affected.">
          <div className="flex justify-end gap-2"><DialogClose asChild><Button variant="ghost">Cancel</Button></DialogClose>
            <Button variant="danger" onClick={() => { reset(); setOpen(false); router.replace("/login"); }}>Reset everything</Button></div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function AccountMenu() {
  const { user, session } = useSession();
  const db = useApp((s) => s.db);
  const router = useRouter();
  const accounts = useMemo(() => demoAccounts(db), [db]);
  const tenants = useApp((s) => s.db.tenants);
  const tenant = session?.tenantId ? tenants.find((t) => t.id === session.tenantId) : null;
  if (!user || !session) return null;

  const switchAccount = (email: string) => {
    const u = db.users.find((x) => x.email === email)!;
    const s = authService.switchTo(u.id);
    const slug = s.tenantId ? tenants.find((t) => t.id === s.tenantId)!.slug : null;
    router.push(s.role === "super_admin" || s.role === "platform_support" ? "/admin" : s.role === "approver" ? `/t/${slug}/approvals` : s.role === "auditor" ? `/t/${slug}/audit` : `/t/${slug}`);
  };
  // Extra switch targets: one admin-capable user per rich tenant with each client role, to show role differences.
  const roleTargets = db.users.filter((u) => u.tenantId === session.tenantId && !session.supportSessionId && u.active).filter((u, i, arr) => arr.findIndex((x) => x.role === u.role) === i);

  return (
    <Menu>
      <MenuTrigger asChild>
        <button className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-1.5 text-left hover:bg-raised">
          <span aria-hidden className="grid size-7 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent">{user.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}</span>
          <span className="hidden leading-tight sm:block"><span className="block max-w-32 truncate text-sm font-medium">{user.name}</span><span className="block text-[11px] text-muted">{session.supportSessionId ? "Support session" : ROLE_LABEL[user.role]}</span></span>
          <ChevronsUpDown className="size-3.5 text-dim" aria-hidden /><span className="sr-only">, account and demo switcher</span>
        </button>
      </MenuTrigger>
      <MenuContent className="w-72">
        <MenuLabel>Signed in as {user.email}</MenuLabel>
        {tenant && <MenuLabel>Organization: {tenant.name}</MenuLabel>}
        {roleTargets.length > 1 && (<><MenuSeparator /><MenuLabel>Switch role in this organization</MenuLabel>
          {roleTargets.map((u) => <MenuItem key={u.id} onSelect={() => switchAccount(u.email)} disabled={u.id === session.userId}>{ROLE_LABEL[u.role]}<span className="ml-auto text-xs text-dim">{u.name.split(" ")[0]}</span></MenuItem>)}</>)}
        <MenuSeparator /><MenuLabel>Switch demo account</MenuLabel>
        {accounts.map((a) => <MenuItem key={a.email} onSelect={() => switchAccount(a.email)} disabled={a.email === user.email}><span className="flex-1">{a.label}</span><span className="text-xs text-dim">{a.portal}</span></MenuItem>)}
        <MenuSeparator />
        <ResetButton />
        <MenuItem onSelect={() => { authService.signOut(); router.replace("/login"); }}><LogOut className="size-4" aria-hidden />Sign out</MenuItem>
      </MenuContent>
    </Menu>
  );
}

export function SupportBanner() {
  const { session } = useSession();
  const clock = useApp((s) => s.clock);
  const sessions = useApp((s) => s.db.supportSessions);
  const tenants = useApp((s) => s.db.tenants);
  const router = useRouter();
  if (!session?.supportSessionId) return null;
  const sess = sessions.find((x) => x.id === session.supportSessionId);
  const tenant = tenants.find((t) => t.id === sess?.tenantId);
  if (!sess || !tenant) return null;
  const left = Math.max(0, Math.round((Date.parse(sess.expiresAt) - Date.parse(clock)) / 1000));
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-warn/40 bg-warn-soft px-4 py-2 text-sm text-warn">
      <span className="inline-flex items-center gap-2 font-medium"><Timer className="size-4" aria-hidden />Support session: viewing {tenant.name} read-only</span>
      <span className="tabular">{fmtClock(left)} remaining</span>
      <span className="hidden text-xs sm:inline">Reason: {sess.reason}</span>
      <Button size="sm" variant="outline" className="ml-auto border-warn/50 text-warn" onClick={() => { authService.endSupportSession(); router.push(`/admin/clients/${tenant.id}`); }}>End session</Button>
    </div>
  );
}

export function Shell({ kind, slug, name, children }: { kind: "admin" | "client"; slug: string | null; name: string; children: React.ReactNode }) {
  const [mobile, setMobile] = useState(false);
  const setPalette = useApp((s) => s.setPalette);
  const setGuided = useApp((s) => s.setGuided);
  const groups = kind === "admin" ? ADMIN_NAV : CLIENT_NAV;
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-surface lg:flex">
        <div className="px-4 py-4"><Logo sub={name} /></div>
        <Sidebar groups={groups} slug={slug} />
      </aside>
      {mobile && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobile(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-surface shadow-2xl" aria-label="Navigation">
            <div className="flex items-center justify-between px-4 py-4"><Logo sub={name} /><button aria-label="Close menu" onClick={() => setMobile(false)}><X className="size-5" /></button></div>
            <Sidebar groups={groups} slug={slug} onNavigate={() => setMobile(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <SimRunner />
        <SupportBanner />
        <header className="sticky top-0 z-30 flex flex-wrap items-center gap-2 border-b border-line bg-bg/90 px-4 py-2.5 backdrop-blur">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setMobile(true)}><MenuIcon className="size-5" /></Button>
          <button onClick={() => setPalette(true)} className="flex h-9 min-w-0 max-w-sm flex-1 items-center gap-2 rounded-md border border-line-strong bg-surface px-3 text-sm text-dim hover:text-fg" aria-label="Search or jump to... Ctrl K">
            <Search className="size-4" aria-hidden /><span className="flex-1 truncate text-left">Search or jump to...</span><Kbd>Ctrl K</Kbd>
          </button>
          <div className="ml-auto flex items-center gap-1.5">
            <DemoLabel className="hidden md:inline-flex" />
            <Button variant="ghost" size="sm" onClick={() => setGuided({ active: true, step: 0 })} className="hidden lg:inline-flex"><Play className="size-3.5" aria-hidden />Guided demo</Button>
            <Notifications />
            <ThemeToggle />
            <AccountMenu />
          </div>
          <DemoLabel className="w-full justify-center md:hidden" />
        </header>
        <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6" tabIndex={-1}>{children}</main>
      </div>
    </div>
  );
}
