import { ServiceError, type AdminContext, type TenantContext } from "@/domain/context";
import type { Db } from "@/domain/db";
import { can, type Permission } from "@/domain/permissions";
import type { AuditEntry } from "@/domain/schemas";
import { useApp } from "@/stores/app-store";

const DELAY_MS = 140;

/** Mock latency so loading states are visible. Zero under test. */
export const latency = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, typeof process !== "undefined" && process.env.VITEST ? 0 : DELAY_MS));

export const getDb = (): Db => useApp.getState().db;
export const nowIso = (): string => useApp.getState().clock;
export const touch = (): void => useApp.getState().bump();

let seq = 0;
export const newId = (prefix: string): string => `${prefix}_${++seq}_${Date.parse(nowIso()) % 100000}`;

/** Confirms the tenant exists and, for support sessions, that the session is still live. */
export function assertTenant(ctx: TenantContext): void {
  const db = getDb();
  const tenant = db.tenants.find((t) => t.id === ctx.tenantId);
  if (!tenant) throw new ServiceError("not_found");
  if (ctx.supportSessionId) {
    const s = db.supportSessions.find((x) => x.id === ctx.supportSessionId && x.tenantId === ctx.tenantId);
    if (!s || s.endedAt || Date.parse(nowIso()) >= Date.parse(s.expiresAt)) throw new ServiceError("support_session_expired", "The support session has ended.");
  }
}

export function guardRead(ctx: TenantContext, perm: Permission): void {
  assertTenant(ctx);
  if (!can(ctx.role, perm)) throw new ServiceError("forbidden", "Your role cannot do this.");
}

/** Writes are never allowed inside a support session, whatever the role. */
export function guardWrite(ctx: TenantContext, perm: Permission): void {
  guardRead(ctx, perm);
  if (ctx.supportSessionId) throw new ServiceError("forbidden", "Support sessions are read-only.");
  const tenant = getDb().tenants.find((t) => t.id === ctx.tenantId);
  if (tenant?.status === "suspended") throw new ServiceError("forbidden", "This workspace is suspended.");
}

export function guardAdmin(ctx: AdminContext, perm: Permission): void {
  if (!can(ctx.role, perm)) throw new ServiceError("forbidden", "Your role cannot do this.");
}

export function writeAudit(entry: Omit<AuditEntry, "id" | "ts">): AuditEntry {
  const e: AuditEntry = { ...entry, id: newId("aud"), ts: nowIso() };
  const db = getDb();
  if (entry.tenantId) db.audit.unshift(e);
  else db.platformAudit.unshift(e);
  return e;
}

export function userName(userId: string): string {
  return getDb().users.find((u) => u.id === userId)?.name ?? "Unknown";
}

export interface Page<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
}

export function paginate<T>(rows: T[], page: number, pageSize: number): Page<T> {
  const safePage = Math.max(0, Math.min(page, Math.max(0, Math.ceil(rows.length / pageSize) - 1)));
  return { rows: rows.slice(safePage * pageSize, (safePage + 1) * pageSize), total: rows.length, page: safePage, pageSize };
}
