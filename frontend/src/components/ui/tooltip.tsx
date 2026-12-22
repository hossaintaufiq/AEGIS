"use client";

import * as T from "@radix-ui/react-tooltip";

export function Tip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal><T.Content sideOffset={6} className="z-[80] max-w-xs rounded-md border border-line-strong bg-raised px-2.5 py-1.5 text-xs shadow-lg">{label}</T.Content></T.Portal>
    </T.Root>
  );
}
