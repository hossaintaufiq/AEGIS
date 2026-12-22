"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronsLeft, ChevronsRight, FlaskConical, Play } from "lucide-react";
import { NAV_ITEMS, SIMULATION_HREF } from "./nav";
import { Wordmark } from "./Logo";
import { useAegisStore } from "@/stores/aegis-store";
import { cn } from "@/lib/utils/format";
import { Tip } from "@/components/shared/Tooltip";

function NavLink({ href, label, icon: Icon, collapsed, active, accent }: { href: string; label: string; icon: typeof Play; collapsed: boolean; active: boolean; accent?: boolean }) {
  const setMobileNav = useAegisStore((s) => s.setMobileNav);
  return (
    <Link
      href={href}
      onClick={() => setMobileNav(false)}
      aria-current={active ? "page" : undefined}
      title={collapsed ? label : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-md px-2.5 py-2 text-[13px] transition-colors",
        collapsed && "justify-center",
        active ? "bg-raised text-fg" : "text-muted hover:bg-raised/60 hover:text-fg",
        accent && !active && "text-accent",
      )}
    >
      {active && <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-accent" />}
      <Icon className={cn("size-4 shrink-0", active && "text-accent")} aria-hidden />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const collapsed = useAegisStore((s) => s.ui.sidebarCollapsed);
  const mobileOpen = useAegisStore((s) => s.ui.mobileNavOpen);
  const toggle = useAegisStore((s) => s.toggleSidebar);
  const setMobileNav = useAegisStore((s) => s.setMobileNav);
  const environment = useAegisStore((s) => s.environment);
  const degraded = useAegisStore((s) => s.agents.filter((a) => a.status === "degraded").length);

  // On mobile the drawer is always expanded.
  const isCollapsed = collapsed;

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setMobileNav(false)} aria-hidden />}
      <aside
        aria-label="Primary"
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex flex-col border-r border-line bg-panel transition-[width,transform] duration-200",
          "w-60 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          isCollapsed ? "lg:w-[60px]" : "lg:w-60",
        )}
      >
        <div className={cn("flex h-14 items-center border-b border-line px-4", isCollapsed && "lg:justify-center lg:px-0")}>
          <Wordmark collapsed={isCollapsed} />
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-3" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.href}
              {...item}
              collapsed={isCollapsed}
              active={item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)}
            />
          ))}
          <div className="my-3 border-t border-line" />
          <NavLink href={SIMULATION_HREF} label="Run Security Simulation" icon={Play} collapsed={isCollapsed} active={pathname === SIMULATION_HREF} accent />
        </nav>

        <div className="space-y-2 border-t border-line p-2.5">
          <div className={cn("rounded-md border border-violet/25 bg-violet/5 px-2.5 py-2", isCollapsed && "lg:flex lg:justify-center lg:px-0")}>
            <div className="flex items-center gap-2">
              <FlaskConical className="size-3.5 shrink-0 text-violet" aria-hidden />
              {!isCollapsed && (
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-violet">Demo Environment</div>
                  <div className="truncate text-[11px] text-muted">{environment}</div>
                </div>
              )}
            </div>
          </div>

          {!isCollapsed && (
            <div className="flex items-center justify-between px-1 text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <span className={cn("size-1.5 rounded-full", degraded ? "bg-warn" : "bg-ok")} />
                {degraded ? "Partially degraded" : "All systems operational"}
              </span>
              <Tip text="Simulated system status derived from agent states." side="top" />
            </div>
          )}

          <div className={cn("flex items-center gap-2.5 rounded-md px-1.5 py-1.5", isCollapsed && "lg:justify-center")}>
            <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-violet text-[11px] font-semibold text-base">DA</div>
            {!isCollapsed && (
              <div className="min-w-0 leading-tight">
                <div className="truncate text-[13px] font-medium text-fg">Demo Analyst</div>
                <div className="truncate text-[11px] text-dim">Security Operations</div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggle}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden w-full items-center justify-center gap-2 rounded-md border border-line py-1.5 text-xs text-muted transition-colors hover:border-accent/40 hover:text-fg lg:flex"
          >
            {isCollapsed ? <ChevronsRight className="size-4" /> : <><ChevronsLeft className="size-4" /> Collapse</>}
          </button>
        </div>
      </aside>
    </>
  );
}
