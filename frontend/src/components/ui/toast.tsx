"use client";

import { useEffect } from "react";
import { CheckCircle2, Info, XCircle, X } from "lucide-react";
import { useApp } from "@/stores/app-store";
import { cn } from "@/lib/utils";

const ICON = { success: CheckCircle2, error: XCircle, info: Info };
const TONE = { success: "text-ok", error: "text-crit", info: "text-accent" };

export function Toaster() {
  const toasts = useApp((s) => s.toasts);
  const dismiss = useApp((s) => s.dismissToast);
  useEffect(() => {
    if (!toasts.length) return;
    const t = setTimeout(() => dismiss(toasts[0].id), 4200);
    return () => clearTimeout(t);
  }, [toasts, dismiss]);
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[90] flex w-80 flex-col gap-2" role="status" aria-live="polite">
      {toasts.map((t) => {
        const Icon = ICON[t.kind];
        return (
          <div key={t.id} className="pointer-events-auto flex items-start gap-2.5 rounded-lg border border-line-strong bg-raised p-3 shadow-xl">
            <Icon className={cn("mt-0.5 size-4 shrink-0", TONE[t.kind])} aria-hidden />
            <p className="flex-1 text-sm">{t.title}</p>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss notification" className="text-dim hover:text-fg"><X className="size-4" /></button>
          </div>
        );
      })}
    </div>
  );
}
