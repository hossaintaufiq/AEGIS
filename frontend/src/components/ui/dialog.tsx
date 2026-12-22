"use client";

import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({ title, description, children, className, side, focusSelector }: { title: string; description?: string; children: React.ReactNode; className?: string; side?: "right"; focusSelector?: string }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/60" />
      <D.Content
        onOpenAutoFocus={focusSelector ? (e) => { const el = (e.currentTarget as HTMLElement).querySelector<HTMLElement>(focusSelector); if (el) { e.preventDefault(); el.focus(); } } : undefined}
        className={cn(
          "fixed z-50 border border-line-strong bg-surface shadow-2xl focus:outline-none",
          side === "right" ? "inset-y-0 right-0 flex w-full max-w-lg flex-col" : "left-1/2 top-1/2 max-h-[88vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl",
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div><D.Title className="text-base font-semibold">{title}</D.Title>
            {description ? <D.Description className="mt-1 text-sm text-muted">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}</div>
          <D.Close aria-label="Close" className="rounded p-1 text-dim hover:bg-raised hover:text-fg"><X className="size-4" /></D.Close>
        </div>
        <div className={cn("px-5 py-4", side === "right" && "flex-1 overflow-y-auto")}>{children}</div>
      </D.Content>
    </D.Portal>
  );
}
