"use client";

import { useEffect } from "react";
import { authService } from "@/services/auth";
import { simTick } from "@/sim/engine";
import { useApp } from "@/stores/app-store";

/** Drives scenario time and expires support sessions. One interval, mounted once in each shell. */
export function SimRunner() {
  const phase = useApp((s) => s.sim?.phase);
  const speed = useApp((s) => s.sim?.speed ?? 1);
  const live = phase === "running" || phase === "waiting_approval";

  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => { simTick(); authService.expireSupportSessions(); }, 1000 / speed);
    return () => clearInterval(t);
  }, [live, speed]);

  const hasSupport = useApp((s) => !!s.session?.supportSessionId);
  useEffect(() => {
    if (!hasSupport || live) return;
    const t = setInterval(() => { useApp.getState().tick(); authService.expireSupportSessions(); }, 1000);
    return () => clearInterval(t);
  }, [hasSupport, live]);
  return null;
}
