"use client";

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Moon, Play, RotateCcw, Search, ShieldAlert, Sun, LogOut } from "lucide-react";
import { ADMIN_NAV, CLIENT_NAV } from "@/config/nav";
import { can, isAdminRole } from "@/domain/permissions";
import { useSession, useTenantCtx } from "@/hooks/use-session";
import { authService } from "@/services/auth";
import { incidentService } from "@/services/incidents";
import { useApp } from "@/stores/app-store";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { IncidentRow } from "@/services/incidents";

const item = "flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-sm aria-selected:bg-accent-soft aria-selected:text-accent";

export function CommandPalette() {
  const open = useApp((s) => s.paletteOpen);
  const setOpen = useApp((s) => s.setPalette);
  const theme = useApp((s) => s.theme);
  const setTheme = useApp((s) => s.setTheme);
  const reset = useApp((s) => s.resetAll);
  const setGuided = useApp((s) => s.setGuided);
  const tenants = useApp((s) => s.db.tenants);
  const { session } = useSession();
  const ctx = useTenantCtx();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; rows: IncidentRow[] }>({ q: "", rows: [] });
  const searchable = open && !!ctx && q.trim().length >= 2 && can(ctx.role, "incident.read");
  const hits = searchable && found.q === q ? found.rows : [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); useApp.getState().setPalette(!useApp.getState().paletteOpen); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!searchable || !ctx) return;
    let live = true;
    incidentService.list(ctx, { q, pageSize: 5 }).then((r) => { if (live) setFound({ q, rows: r.rows }); }, () => {});
    return () => { live = false; };
  }, [searchable, q, ctx]);

  const slug = session?.tenantId ? tenants.find((t) => t.id === session.tenantId)?.slug ?? "" : "";
  const nav = useMemo(() => {
    if (!session) return [];
    const groups = isAdminRole(session.role) && !session.supportSessionId ? ADMIN_NAV : CLIENT_NAV;
    return groups.flatMap((g) => g.items.filter((i) => can(session.role, i.perm)).map((i) => ({ ...i, href: i.href.replace("{t}", slug), group: g.label })));
  }, [session, slug]);

  const go = (href: string) => { setOpen(false); setQ(""); router.push(href); };
  if (!session) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQ(""); }}>
      <DialogContent title="Command palette" description="Jump to a screen, find an incident, or run a demo action." focusSelector="[cmdk-input]" className="max-w-xl overflow-hidden p-0 [&>div:last-child]:p-0">
        <Command label="Command palette" shouldFilter className="flex max-h-[60vh] flex-col">
          <div className="flex items-center gap-2 border-b border-line px-4"><Search className="size-4 text-dim" aria-hidden /><Command.Input value={q} onValueChange={setQ} placeholder="Type a screen, incident ID or action..." className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-dim" /></div>
          <Command.List className="scroll-thin overflow-y-auto p-2">
            <Command.Empty className="px-3 py-8 text-center text-sm text-muted">Nothing found.</Command.Empty>
            {hits.length > 0 && <Command.Group heading="Incidents" className="mb-1 text-xs text-dim [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5">{hits.map((h) => <Command.Item key={h.id} value={`incident ${h.id} ${h.title}`} onSelect={() => go(`/t/${slug}/incidents/${h.id}`)} className={item}><ShieldAlert className="size-4 shrink-0" aria-hidden /><span className="font-mono text-xs">{h.id}</span><span className="truncate">{h.title}</span></Command.Item>)}</Command.Group>}
            <Command.Group heading="Go to" className="mb-1 text-xs text-dim [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5">
              {nav.map((n) => <Command.Item key={n.href} value={`go ${n.label} ${n.group}`} onSelect={() => go(n.href)} className={item}><n.icon className="size-4 shrink-0" aria-hidden />{n.label}<span className="ml-auto text-xs text-dim">{n.group}</span></Command.Item>)}
            </Command.Group>
            <Command.Group heading="Actions" className="text-xs text-dim [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5">
              <Command.Item value="start guided demo presenter tour" onSelect={() => { setOpen(false); setGuided({ active: true, step: 0 }); }} className={item}><Play className="size-4" aria-hidden />Start guided demo</Command.Item>
              <Command.Item value="toggle theme dark light" onSelect={() => { setTheme(theme === "dark" ? "light" : "dark"); setOpen(false); }} className={item}>{theme === "dark" ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}Switch to {theme === "dark" ? "light" : "dark"} theme</Command.Item>
              <Command.Item value="reset demo restore" onSelect={() => { setOpen(false); reset(); router.replace("/login"); }} className={item}><RotateCcw className="size-4" aria-hidden />Reset demo</Command.Item>
              <Command.Item value="sign out log out" onSelect={() => { setOpen(false); authService.signOut(); router.replace("/login"); }} className={item}><LogOut className="size-4" aria-hidden />Sign out</Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
