"use client";

import { useEffect } from "react";
import * as Tooltip from "@radix-ui/react-tooltip";
import { persistNow, useApp } from "@/stores/app-store";
import { Toaster } from "@/components/ui/toast";
import { CommandPalette } from "@/features/demo/command-palette";
import { GuidedDemo } from "@/features/demo/guided-demo";

export function Providers({ children }: { children: React.ReactNode }) {
  const hydrate = useApp((s) => s.hydrate);
  const theme = useApp((s) => s.theme);
  const hydrated = useApp((s) => s.hydrated);

  useEffect(() => { hydrate(); }, [hydrate]);

  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
  }, [theme]);

  // Debounced persistence of the whole demo state under one versioned key.
  useEffect(() => {
    if (!hydrated) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let dirty = false;
    const flush = () => { clearTimeout(timer); if (dirty) { dirty = false; persistNow(); } };
    const unsub = useApp.subscribe(() => {
      dirty = true;
      clearTimeout(timer);
      timer = setTimeout(flush, 400);
    });
    // A reload or tab close inside the debounce window must not lose the last change.
    const onHide = () => { if (document.visibilityState === "hidden") flush(); };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => { flush(); unsub(); window.removeEventListener("pagehide", flush); document.removeEventListener("visibilitychange", onHide); };
  }, [hydrated]);

  return (
    <Tooltip.Provider delayDuration={250}>
      {children}
      <CommandPalette />
      <GuidedDemo />
      <Toaster />
    </Tooltip.Provider>
  );
}
