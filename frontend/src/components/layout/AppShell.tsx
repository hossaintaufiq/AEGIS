"use client";

import { useEffect, type ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { useAegisStore } from "@/stores/aegis-store";
import { simulationEngine } from "@/lib/simulation/engine";
import { cn } from "@/lib/utils/format";

/** Subscribes the store to the single central simulation clock. */
function SimulationDriver() {
  useEffect(() => {
    const unsubscribe = simulationEngine.subscribe(() => useAegisStore.getState().tick());
    return unsubscribe;
  }, []);
  return null;
}

export function AppShell({ children }: { children: ReactNode }) {
  const collapsed = useAegisStore((s) => s.ui.sidebarCollapsed);
  const reduceMotion = useAegisStore((s) => s.ui.reduceMotion);

  return (
    <div className={cn("relative z-10 min-h-screen", reduceMotion && "reduce-motion")}>
      <SimulationDriver />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-accent focus:px-3 focus:py-1.5 focus:text-base">
        Skip to content
      </a>
      <Sidebar />
      <div className={cn("flex min-h-screen flex-col transition-[padding] duration-200", collapsed ? "lg:pl-[60px]" : "lg:pl-60")}>
        <Topbar />
        <main id="main" className="flex-1 px-4 py-5 lg:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
