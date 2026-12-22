"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Bell, Check, ChevronDown, ChevronRight, HeartPulse, LogOut, Menu, Search, Settings, User } from "lucide-react";
import { labelForPath } from "./nav";
import { ENVIRONMENTS, useAegisStore } from "@/stores/aegis-store";
import { MenuItem, Popover } from "@/components/shared/Dropdown";
import { SeverityBadge } from "@/components/shared/ui";
import { cn, relative } from "@/lib/utils/format";
import type { DetailKind } from "@/types";

const ROUTE_FOR: Record<DetailKind, string> = {
  agent: "/agents",
  incident: "/incidents",
  vulnerability: "/vulnerabilities",
  asset: "/infrastructure",
};

interface Result {
  kind: DetailKind;
  id: string;
  title: string;
  hint: string;
}

function GlobalSearch() {
  const router = useRouter();
  const agents = useAegisStore((s) => s.agents);
  const incidents = useAegisStore((s) => s.incidents);
  const vulns = useAegisStore((s) => s.vulnerabilities);
  const assets = useAegisStore((s) => s.assets);
  const openDetail = useAegisStore((s) => s.openDetail);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const results = useMemo<Result[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const out: Result[] = [];
    for (const a of agents) if (`${a.name} ${a.role}`.toLowerCase().includes(q)) out.push({ kind: "agent", id: a.id, title: a.name, hint: `Agent · ${a.role}` });
    for (const i of incidents) if (`${i.id} ${i.title}`.toLowerCase().includes(q)) out.push({ kind: "incident", id: i.id, title: `${i.id} ${i.title}`, hint: "Incident" });
    for (const v of vulns) if (`${v.id} ${v.title}`.toLowerCase().includes(q)) out.push({ kind: "vulnerability", id: v.id, title: v.title, hint: `Vulnerability · ${v.id}` });
    for (const a of assets) if (`${a.id} ${a.type}`.toLowerCase().includes(q)) out.push({ kind: "asset", id: a.id, title: a.id, hint: `Asset · ${a.type}` });
    return out.slice(0, 8);
  }, [query, agents, incidents, vulns, assets]);

  const go = (r: Result) => {
    openDetail(r.kind, r.id);
    router.push(ROUTE_FOR[r.kind]);
    setOpen(false);
    setQuery("");
  };

  return (
    <div ref={ref} className="relative w-full max-w-md">
      <label className="relative block">
        <span className="sr-only">Search agents, incidents, vulnerabilities and assets</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-dim" aria-hidden />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results[0]) go(results[0]);
          }}
          placeholder="Search incidents, assets, agents, vulnerabilities"
          className="h-9 w-full rounded-md border border-line bg-base/70 pl-9 pr-12 text-[13px] text-fg placeholder:text-dim focus:border-accent/60 focus:outline-none"
        />
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-line px-1.5 text-[10px] text-dim sm:block">Ctrl K</kbd>
      </label>
      {open && query.trim() && (
        <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-lg border border-line bg-raised shadow-2xl">
          {results.length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-muted">No matches for &ldquo;{query}&rdquo;</p>
          ) : (
            <ul>
              {results.map((r) => (
                <li key={`${r.kind}-${r.id}`}>
                  <button type="button" onClick={() => go(r)} className="flex w-full flex-col px-3 py-2 text-left hover:bg-panel">
                    <span className="truncate text-[13px] text-fg">{r.title}</span>
                    <span className="text-[11px] text-dim">{r.hint}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const router = useRouter();
  const notifications = useAegisStore((s) => s.notifications);
  const clock = useAegisStore((s) => s.clock);
  const markRead = useAegisStore((s) => s.markNotificationRead);
  const markAll = useAegisStore((s) => s.markAllNotificationsRead);
  const openDetail = useAegisStore((s) => s.openDetail);
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <Popover
      label={`Notifications, ${unread} unread`}
      triggerClassName="relative size-9 justify-center text-muted hover:bg-raised hover:text-fg"
      panelClassName="w-[22rem] p-0"
      trigger={
        <>
          <Bell className="size-4" />
          {unread > 0 && (
            <span className="absolute right-1.5 top-1.5 flex min-w-4 items-center justify-center rounded-full bg-crit px-1 text-[10px] font-semibold leading-4 text-white">{unread > 9 ? "9+" : unread}</span>
          )}
        </>
      }
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
            <span className="text-[13px] font-semibold">Notifications</span>
            <button type="button" onClick={markAll} disabled={unread === 0} className="flex items-center gap-1 text-xs text-accent disabled:text-dim">
              <Check className="size-3" /> Mark all read
            </button>
          </div>
          {notifications.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-muted">You are all caught up.</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {notifications.slice(0, 12).map((n) => (
                <li key={n.id} className="border-b border-line/60 last:border-0">
                  <button
                    type="button"
                    onClick={() => {
                      markRead(n.id);
                      if (n.link) {
                        openDetail(n.link.kind, n.link.id);
                        router.push(ROUTE_FOR[n.link.kind]);
                      }
                      close();
                    }}
                    className="flex w-full gap-2.5 px-3 py-2.5 text-left hover:bg-panel"
                  >
                    <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-accent")} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13px] font-medium text-fg">{n.title}</span>
                        <SeverityBadge severity={n.severity} />
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">{n.body}</span>
                      <span className="mt-1 block text-[11px] text-dim">{relative(n.time, clock)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Popover>
  );
}

export function Topbar() {
  const pathname = usePathname();
  const environment = useAegisStore((s) => s.environment);
  const setEnvironment = useAegisStore((s) => s.setEnvironment);
  const setMobileNav = useAegisStore((s) => s.setMobileNav);
  const agents = useAegisStore((s) => s.agents);
  const degraded = useMemo(() => agents.filter((a) => a.status === "degraded"), [agents]);
  const label = labelForPath(pathname);

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-base/85 px-4 backdrop-blur lg:px-6">
      <button type="button" aria-label="Open navigation" onClick={() => setMobileNav(true)} className="rounded-md p-2 text-muted hover:bg-raised hover:text-fg lg:hidden">
        <Menu className="size-4" />
      </button>

      <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-xs text-muted md:flex">
        <Link href="/" className="hover:text-fg">AEGIS</Link>
        <ChevronRight className="size-3 text-dim" aria-hidden />
        <span className="font-medium text-fg" aria-current="page">{label}</span>
      </nav>

      <div className="flex flex-1 justify-center px-2">
        <GlobalSearch />
      </div>

      <div className="flex items-center gap-1.5">
        <Popover
          label="Select environment"
          triggerClassName="hidden h-9 border border-line bg-panel px-2.5 text-xs text-fg hover:border-accent/40 xl:flex"
          trigger={
            <>
              <span className="size-1.5 rounded-full bg-violet" />
              {environment}
              <ChevronDown className="size-3 text-dim" />
            </>
          }
        >
          {(close) =>
            ENVIRONMENTS.map((env) => (
              <MenuItem
                key={env}
                active={env === environment}
                onClick={() => {
                  setEnvironment(env);
                  close();
                }}
              >
                {env === environment ? <Check className="size-3.5" /> : <span className="size-3.5" />}
                {env}
              </MenuItem>
            ))
          }
        </Popover>

        <div
          className="hidden h-9 items-center gap-1.5 rounded-md px-2 text-xs text-muted md:flex"
          title={degraded.length ? `Degraded: ${degraded.map((a) => a.name).join(", ")}` : "All agents and services operational (simulated)"}
        >
          <HeartPulse className={cn("size-4", degraded.length ? "text-warn" : "text-ok")} aria-hidden />
          <span>{degraded.length ? "Degraded" : "Healthy"}</span>
        </div>

        <Notifications />

        <Popover
          label="User menu"
          triggerClassName="size-9 justify-center"
          trigger={<span className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-accent to-violet text-[11px] font-semibold text-base">DA</span>}
        >
          {(close) => (
            <>
              <div className="border-b border-line px-2.5 py-2">
                <div className="text-[13px] font-medium">Demo Analyst</div>
                <div className="text-[11px] text-dim">demo-analyst@aegis.example</div>
              </div>
              <Link href="/settings" onClick={close} role="menuitem" className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] hover:bg-panel">
                <Settings className="size-3.5" /> Settings
              </Link>
              <Link href="/audit" onClick={close} role="menuitem" className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] hover:bg-panel">
                <User className="size-3.5" /> My activity
              </Link>
              <MenuItem onClick={close}>
                <LogOut className="size-3.5" /> Sign out (disabled in demo)
              </MenuItem>
            </>
          )}
        </Popover>
      </div>
    </header>
  );
}
