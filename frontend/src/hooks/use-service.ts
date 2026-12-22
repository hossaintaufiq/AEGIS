"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ServiceError } from "@/domain/context";
import { useApp } from "@/stores/app-store";

export interface ServiceState<T> {
  data: T | null;
  error: ServiceError | Error | null;
  loading: boolean;
  reload: () => void;
}

/**
 * Runs an async service call and re-runs it when any mutation bumps the db version,
 * so every screen stays in step. Keeps the previous data visible while refetching.
 */
export function useService<T>(fn: () => Promise<T>, deps: React.DependencyList, enabled = true): ServiceState<T> {
  const version = useApp((s) => s.dbVersion);
  const [state, setState] = useState<{ data: T | null; error: Error | null; loading: boolean }>({ data: null, error: null, loading: true });
  const fnRef = useRef(fn);
  useEffect(() => { fnRef.current = fn; });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    fnRef.current().then(
      (data) => { if (live) setState({ data, error: null, loading: false }); },
      (error: Error) => { if (live) setState((p) => ({ data: p.data, error, loading: false })); },
    );
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, tick, enabled, ...deps]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

/** Runs a write, shows a toast, and returns whether it worked. */
export function useAction() {
  const push = useApp((s) => s.pushToast);
  const [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>, success?: string): Promise<{ ok: true; value: T } | { ok: false; error: Error }> => {
    setBusy(true);
    try {
      const value = await fn();
      if (success) push(success, "success");
      return { ok: true, value };
    } catch (e) {
      const error = e as Error;
      push(error.message || "Something went wrong.", "error");
      return { ok: false, error };
    } finally {
      setBusy(false);
    }
  }, [push]);
  return { run, busy };
}
