import type { ReactNode } from "react";
import { Info } from "lucide-react";

/** CSS-only tooltip, also revealed on keyboard focus. */
export function Tip({ text, children, side = "top" }: { text: string; children?: ReactNode; side?: "top" | "bottom" }) {
  return (
    <span className="group/tip relative inline-flex">
      {children ?? (
        <button type="button" aria-label={text} className="text-dim transition-colors hover:text-fg">
          <Info className="size-3.5" />
        </button>
      )}
      <span
        role="tooltip"
        className={`pointer-events-none absolute left-1/2 z-50 w-56 -translate-x-1/2 rounded-md border border-line bg-raised px-2.5 py-1.5 text-left text-xs font-normal normal-case leading-snug tracking-normal text-muted opacity-0 shadow-xl transition-opacity group-focus-within/tip:opacity-100 group-hover/tip:opacity-100 ${
          side === "top" ? "bottom-full mb-2" : "top-full mt-2"
        }`}
      >
        {text}
      </span>
    </span>
  );
}
