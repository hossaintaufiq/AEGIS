"use client";

import * as M from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";

export const Menu = M.Root;
export const MenuTrigger = M.Trigger;
export const MenuContent = ({ className, ...p }: React.ComponentProps<typeof M.Content>) => (
  <M.Portal><M.Content align="end" sideOffset={6} className={cn("z-[70] min-w-52 rounded-lg border border-line-strong bg-raised p-1 shadow-xl", className)} {...p} /></M.Portal>
);
export const MenuItem = ({ className, ...p }: React.ComponentProps<typeof M.Item>) => (
  <M.Item className={cn("flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-line data-[disabled]:opacity-40", className)} {...p} />
);
export const MenuLabel = ({ className, ...p }: React.ComponentProps<typeof M.Label>) => <M.Label className={cn("px-2.5 py-1.5 text-xs font-medium text-dim", className)} {...p} />;
export const MenuSeparator = () => <M.Separator className="my-1 h-px bg-line" />;
