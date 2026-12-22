"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Filters live in the URL so a view can be shared, refreshed and navigated back to. */
export function useUrlState() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const get = useCallback((key: string, fallback = "") => params.get(key) ?? fallback, [params]);
  const getNum = useCallback((key: string, fallback = 0) => { const n = Number(params.get(key)); return Number.isFinite(n) && params.has(key) ? n : fallback; }, [params]);

  const set = useCallback((patch: Record<string, string | number | null | undefined>, opts: { keepPage?: boolean } = {}) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === undefined || v === "" || v === 0 && k === "page") next.delete(k); else next.set(k, String(v));
    }
    if (!opts.keepPage && !("page" in patch)) next.delete("page");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  return { get, getNum, set };
}
