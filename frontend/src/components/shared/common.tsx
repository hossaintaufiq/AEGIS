"use client";

import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Inbox, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Skeleton } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { ServiceError } from "@/domain/context";

export function PageHeader({ title, description, actions, back }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-5">
      {back && <Link href={back.href} className="mb-2 inline-flex items-center gap-1 text-xs text-muted hover:text-fg"><ChevronLeft className="size-3.5" aria-hidden />{back.label}</Link>}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><h1 className="text-xl font-semibold tracking-tight">{title}</h1>{description && <p className="mt-1 max-w-3xl text-sm text-muted">{description}</p>}</div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Stat({ label, value, sub, tone, href }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "crit" | "high" | "warn" | "ok" | "accent"; href?: string }) {
  const body = (
    <Card className={cn("p-4", href && "transition-colors hover:border-line-strong")}>
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className={cn("tabular mt-1.5 text-2xl font-semibold tracking-tight", tone === "crit" && "text-crit", tone === "high" && "text-high", tone === "warn" && "text-warn", tone === "ok" && "text-ok", tone === "accent" && "text-accent")}>{value}</p>
      {sub && <p className="mt-1 text-xs text-dim">{sub}</p>}
    </Card>
  );
  return href ? <Link href={href} className="block rounded-xl">{body}</Link> : body;
}

export function EmptyState({ title, body, action, icon: Icon = Inbox }: { title: string; body?: string; action?: React.ReactNode; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong px-6 py-14 text-center">
      <Icon className="mb-3 size-8 text-dim" aria-hidden />
      <p className="text-sm font-medium">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorPanel({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  const notFound = error instanceof ServiceError && error.code === "not_found";
  return (
    <div role="alert" className="flex flex-col items-center rounded-xl border border-crit/40 bg-crit-soft px-6 py-12 text-center">
      <AlertTriangle className="mb-3 size-8 text-crit" aria-hidden />
      <p className="text-sm font-semibold">{notFound ? "We could not find that" : "Something went wrong"}</p>
      <p className="mt-1 max-w-md text-sm text-muted">{notFound ? "It may not exist, or it is not part of your organization." : error.message}</p>
      {onRetry && !notFound && <Button className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function AccessDenied({ title = "You do not have access to this", body, action }: { title?: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-24 text-center">
      <ShieldAlert className="mb-4 size-10 text-warn" aria-hidden />
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-muted">{body ?? "Your role does not include this area. If you think this is a mistake, ask a Client Admin."}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return <div className="space-y-2 p-4" aria-busy="true" aria-label="Loading">{Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-9 w-full" />)}</div>;
}

export function Pagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-xs text-muted">
      <span className="tabular">{from}–{to} of {total}</span>
      <div className="flex items-center gap-1">
        <Button size="sm" variant="ghost" disabled={page <= 0} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="size-4" /></Button>
        <span className="tabular px-1">Page {page + 1} of {pages}</span>
        <Button size="sm" variant="ghost" disabled={page >= pages - 1} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="size-4" /></Button>
      </div>
    </div>
  );
}

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  sortKey?: string;
  className?: string;
}

/** Plain accessible table. Sorting, filtering and paging happen in the service, as they would on a real API. */
export function DataTable<T>({ columns, rows, rowKey, sort, dir, onSort, onRowClick, rowHref, selected, onToggle, caption, rowLabel }: {
  columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; sort?: string; dir?: "asc" | "desc"; onSort?: (key: string) => void;
  onRowClick?: (r: T) => void; rowHref?: (r: T) => string; selected?: Set<string>; onToggle?: (id: string) => void; caption: string; rowLabel?: (r: T) => string;
}) {
  return (
    <div className="scroll-thin overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            {onToggle && <th className="w-10 px-4 py-2.5" scope="col"><span className="sr-only">Select</span></th>}
            {columns.map((c) => {
              const active = sort && c.sortKey === sort;
              return (
                <th key={c.key} scope="col" aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined} className={cn("px-4 py-2.5 font-medium", c.className)}>
                  {c.sortKey && onSort ? (
                    <button onClick={() => onSort(c.sortKey!)} className="inline-flex items-center gap-1 hover:text-fg">{c.header}{active ? (dir === "asc" ? <ChevronUp className="size-3.5" aria-hidden /> : <ChevronDown className="size-3.5" aria-hidden />) : null}</button>
                  ) : c.header}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const id = rowKey(r);
            return (
              <tr key={id} className={cn("border-b border-line/60 last:border-0 hover:bg-raised/60", (onRowClick || rowHref) && "cursor-pointer")} onClick={onRowClick ? () => onRowClick(r) : undefined}>
                {onToggle && (
                  <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={selected?.has(id) ?? false} onChange={() => onToggle(id)} aria-label={`Select ${rowLabel ? rowLabel(r) : id}`} />
                  </td>
                )}
                {columns.map((c, i) => (
                  <td key={c.key} className={cn("px-4 py-2.5 align-middle", c.className)}>
                    {i === 0 && rowHref ? <Link href={rowHref(r)} className="block rounded focus-visible:outline-offset-4">{c.cell(r)}</Link> : c.cell(r)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Meter({ value, tone = "accent", label }: { value: number; tone?: "accent" | "ok" | "warn" | "crit"; label: string }) {
  const bar = { accent: "bg-accent", ok: "bg-ok", warn: "bg-warn", crit: "bg-crit" }[tone];
  return (
    <div role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-full overflow-hidden rounded-full bg-raised">
      <div className={cn("h-full rounded-full", bar)} style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
    </div>
  );
}
