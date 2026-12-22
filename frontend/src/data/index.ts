import { emptyDb, type Db } from "@/domain/db";
import type { AuditEntry, User } from "@/domain/schemas";
import { minsAgo } from "@/lib/clock";
import { generateTenant } from "./generate";
import { PROFILES } from "./profiles";

export const DEMO_PASSWORD = "demo-password";

const platformUsers: User[] = [
  { id: "usr_ad1", tenantId: null, name: "Ravi Castellan", email: "ravi.castellan@aegis.example", role: "super_admin", mfa: true, active: true, lastLoginAt: minsAgo(40), title: "Head of Platform" },
  { id: "usr_ad2", tenantId: null, name: "Tomas Brandt", email: "tomas.brandt@aegis.example", role: "platform_support", mfa: true, active: true, lastLoginAt: minsAgo(130), title: "Support Engineer" },
  { id: "usr_ad3", tenantId: null, name: "Leona Fairweather", email: "leona.fairweather@aegis.example", role: "super_admin", mfa: true, active: true, lastLoginAt: minsAgo(900), title: "Finance and Operations" },
  { id: "usr_ad4", tenantId: null, name: "Idris Kowalczyk", email: "idris.kowalczyk@aegis.example", role: "platform_support", mfa: true, active: true, lastLoginAt: minsAgo(1500), title: "Support Engineer" },
];

function platformAudit(): AuditEntry[] {
  const e = (n: number, m: number, actor: string, action: string, target: string, detail: string, outcome: AuditEntry["outcome"] = "success"): AuditEntry => ({
    id: `paud_${n}`, tenantId: null, ts: minsAgo(m), actorType: actor === "System" ? "system" : "human", actor, action, target, outcome, approvalId: null, detail,
  });
  return [
    e(1, 70, "Ravi Castellan", "Signed in", "Admin portal", "MFA verified."),
    e(2, 600, "Leona Fairweather", "Marked invoice overdue", "Pelham & Moss Retail", "Invoice 2026-11 passed its due date."),
    e(3, 60 * 24 * 3, "Ravi Castellan", "Suspended client", "Dunmere Insurance", "Reason: contract terminated. Data retained per agreement."),
    e(4, 60 * 24 * 5, "Tomas Brandt", "Started support session", "Harbourline Bank", "Reason: investigate delayed SIEM export feed. 30 minutes, read-only."),
    e(5, 60 * 24 * 5 - 31, "System", "Support session expired", "Harbourline Bank", "Session ended automatically."),
    e(6, 60 * 24 * 9, "Ravi Castellan", "Changed plan", "Pelham & Moss Retail", "Trial converted to Growth."),
    e(7, 60 * 24 * 12, "Ravi Castellan", "Created client", "Brightfen Logistics", "Template: logistics defaults."),
    e(8, 60 * 24 * 14, "System", "Cross-tenant access blocked", "Tessaly Cloud", "A user attempted to open another client's workspace.", "denied"),
    e(9, 60 * 24 * 20, "Idris Kowalczyk", "Updated policy template", "Banking defaults", "Raised approvals to two for critical assets."),
    e(10, 60 * 24 * 26, "Ravi Castellan", "Rolled out agent version", "Sentinel 2.5.0", "Staged rollout to 25% of clients."),
  ];
}

export function buildDb(): Db {
  const db = emptyDb();
  for (const profile of PROFILES) {
    const part = generateTenant(profile);
    for (const key of Object.keys(db) as (keyof Db)[]) {
      (db[key] as unknown[]).push(...(part[key] as unknown[]));
    }
  }
  db.users.push(...platformUsers);
  db.platformAudit.push(...platformAudit());
  db.supportSessions.push({ id: "sup_1", tenantId: "ten_harbourline", adminId: "usr_ad2", reason: "Investigate delayed SIEM export feed", startedAt: minsAgo(60 * 24 * 5), expiresAt: minsAgo(60 * 24 * 5 - 30), endedAt: minsAgo(60 * 24 * 5 - 30) });
  db.audit.push({ id: "aud_support1", tenantId: "ten_harbourline", ts: minsAgo(60 * 24 * 5), actorType: "human", actor: "Tomas Brandt (AEGIS support)", action: "Support access session", target: "Harbourline Bank workspace", outcome: "success", approvalId: null, detail: "Read-only, 30 minutes. Reason: investigate delayed SIEM export feed." });
  db.audit.sort((a, b) => b.ts.localeCompare(a.ts));
  return db;
}

export const DEMO_ACCOUNTS = [
  { role: "super_admin", email: "ravi.castellan@aegis.example", label: "Super Admin", portal: "Admin portal" },
  { role: "platform_support", email: "tomas.brandt@aegis.example", label: "Platform Support", portal: "Admin portal" },
  { role: "client_admin", email: "", label: "Client Admin", portal: "Nodibazar" },
  { role: "analyst", email: "", label: "Security Analyst", portal: "Nodibazar" },
  { role: "approver", email: "", label: "Approver", portal: "Nodibazar" },
  { role: "auditor", email: "", label: "Auditor", portal: "Nodibazar" },
] as const;
