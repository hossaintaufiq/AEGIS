import { z } from "zod";

/* ---------- Enums ---------- */
export const SeveritySchema = z.enum(["critical", "high", "medium", "low", "info"]);
export type Severity = z.infer<typeof SeveritySchema>;

export const RoleSchema = z.enum(["super_admin", "platform_support", "client_admin", "analyst", "approver", "auditor"]);
export type Role = z.infer<typeof RoleSchema>;
export const CLIENT_ROLES: Role[] = ["client_admin", "analyst", "approver", "auditor"];
export const ADMIN_ROLES: Role[] = ["super_admin", "platform_support"];

export const TenantStatusSchema = z.enum(["active", "trial", "onboarding", "degraded", "overdue", "suspended"]);
export type TenantStatus = z.infer<typeof TenantStatusSchema>;
export const DeploymentSchema = z.enum(["shared_cloud", "private_cloud", "self_hosted"]);
export type Deployment = z.infer<typeof DeploymentSchema>;
export const PlanIdSchema = z.enum(["trial", "growth", "enterprise"]);
export type PlanId = z.infer<typeof PlanIdSchema>;

export const AgentKeySchema = z.enum(["command", "sentinel", "pathfinder", "vulncore", "investigator", "guardian", "recovery", "oracle"]);
export type AgentKey = z.infer<typeof AgentKeySchema>;
export const AgentStatusSchema = z.enum(["idle", "working", "waiting", "degraded"]);
export type AgentStatus = z.infer<typeof AgentStatusSchema>;

export const IncidentStatusSchema = z.enum(["new", "triaging", "investigating", "awaiting_approval", "contained", "resolved", "false_positive"]);
export type IncidentStatus = z.infer<typeof IncidentStatusSchema>;
export const OPEN_STATUSES: IncidentStatus[] = ["new", "triaging", "investigating", "awaiting_approval", "contained"];

export const ActionKindSchema = z.enum(["revoke_session", "block_ip", "disable_account", "force_password_reset", "isolate_host", "rotate_key", "close_port", "quarantine_asset"]);
export type ActionKind = z.infer<typeof ActionKindSchema>;
export const ActionStatusSchema = z.enum(["proposed", "pending_approval", "approved", "executed", "rejected", "failed_rolled_back", "blocked_by_policy"]);
export type ActionStatus = z.infer<typeof ActionStatusSchema>;
export const PolicyModeSchema = z.enum(["auto", "one_approver", "two_approvers", "forbidden"]);
export type PolicyMode = z.infer<typeof PolicyModeSchema>;
export const CriticalitySchema = z.enum(["critical", "high", "medium", "low"]);
export type Criticality = z.infer<typeof CriticalitySchema>;

export const IntegrationKindSchema = z.enum(["aws", "azure", "gcp", "okta", "auth0", "entra", "cloudflare", "splunk", "github", "log_shipper", "sdk", "webhook"]);
export type IntegrationKind = z.infer<typeof IntegrationKindSchema>;
export const IntegrationStatusSchema = z.enum(["connected", "degraded", "pending", "disconnected"]);
export type IntegrationStatus = z.infer<typeof IntegrationStatusSchema>;

/* ---------- Entities ---------- */
const id = z.string().min(1);
const iso = z.string();

export const TenantSchema = z.object({
  id, slug: z.string(), name: z.string(), industry: z.string(), domain: z.string(),
  plan: PlanIdSchema, deployment: DeploymentSchema, region: z.string(), status: TenantStatusSchema,
  createdAt: iso, renewalAt: iso, mrr: z.number(), featureFlags: z.record(z.string(), z.boolean()),
  onboardingDone: z.record(z.string(), z.boolean()), killSwitch: z.boolean(),
  retentionDays: z.number(), residency: z.string(), ssoEnabled: z.boolean(),
  webhooks: z.array(z.object({ id: z.string(), url: z.string(), events: z.array(z.string()), active: z.boolean() })),
  notificationPrefs: z.record(z.string(), z.boolean()),
});
export type Tenant = z.infer<typeof TenantSchema>;

export const UserSchema = z.object({
  id, tenantId: z.string().nullable(), name: z.string(), email: z.string(), role: RoleSchema,
  mfa: z.boolean(), active: z.boolean(), lastLoginAt: iso.nullable(), title: z.string(),
});
export type User = z.infer<typeof UserSchema>;

export const AssetSchema = z.object({
  id, tenantId: id, name: z.string(), type: z.string(), env: z.string(), criticality: CriticalitySchema,
  ownerId: z.string().nullable(), riskScore: z.number(), ip: z.string(), dependsOn: z.array(z.string()),
});
export type Asset = z.infer<typeof AssetSchema>;

export const IntegrationSchema = z.object({
  id, tenantId: id, kind: IntegrationKindSchema, name: z.string(), status: IntegrationStatusSchema,
  lastEventAt: iso.nullable(), volume: z.array(z.number()), dataTypes: z.array(z.string()),
  permissions: z.array(z.string()), actionPerms: z.record(z.string(), z.boolean()), errors: z.array(z.object({ at: iso, message: z.string() })),
});
export type Integration = z.infer<typeof IntegrationSchema>;

export const EventSchema = z.object({
  id, tenantId: id, ts: iso, source: z.string(), type: z.string(), actor: z.string(), assetId: z.string().nullable(),
  ip: z.string(), severity: SeveritySchema, outcome: z.string(), raw: z.record(z.string(), z.unknown()),
});
export type SecurityEvent = z.infer<typeof EventSchema>;

export const DetectionSchema = z.object({
  id, tenantId: id, ts: iso, rule: z.string(), severity: SeveritySchema, confidence: z.number(),
  eventIds: z.array(z.string()), incidentId: z.string().nullable(), agent: AgentKeySchema,
});
export type Detection = z.infer<typeof DetectionSchema>;

export const EvidenceSchema = z.object({
  id, tenantId: id, incidentId: id, kind: z.string(), summary: z.string(), eventIds: z.array(z.string()),
  assetId: z.string().nullable(), source: AgentKeySchema, ts: iso, confidence: z.number(),
});
export type Evidence = z.infer<typeof EvidenceSchema>;

export const HypothesisSchema = z.object({
  id, tenantId: id, incidentId: id, title: z.string(), likelihood: z.number(),
  supporting: z.array(z.string()), contradicting: z.array(z.string()), verdict: z.enum(["leading", "plausible", "ruled_out"]),
});
export type Hypothesis = z.infer<typeof HypothesisSchema>;

export const CommentSchema = z.object({ id, authorId: id, at: iso, text: z.string() });
export type Comment = z.infer<typeof CommentSchema>;

export const IncidentSchema = z.object({
  id, tenantId: id, title: z.string(), category: z.string(), severity: SeveritySchema, status: IncidentStatusSchema,
  confidence: z.number(), uncertainty: z.string(), ownerId: z.string().nullable(), createdAt: iso, updatedAt: iso,
  summary: z.string(), narrative: z.array(z.object({ text: z.string(), evidenceIds: z.array(z.string()) })),
  assetIds: z.array(z.string()), identities: z.array(z.string()), detectionIds: z.array(z.string()),
  relatedIds: z.array(z.string()), comments: z.array(CommentSchema), falsePositiveReason: z.string().nullable(),
  escalatedUncertain: z.boolean(), scenario: z.string().nullable(), ips: z.array(z.string()),
});
export type Incident = z.infer<typeof IncidentSchema>;

export const AgentSchema = z.object({
  id, tenantId: id, key: AgentKeySchema, status: AgentStatusSchema, currentTask: z.string(), version: z.string(),
  successRate: z.number(), latencyMs: z.number(), costUsd: z.number(), runs: z.number(), queueDepth: z.number(),
  permissions: z.array(z.string()), tools: z.array(z.string()), lastActiveAt: iso,
});
export type Agent = z.infer<typeof AgentSchema>;

export const AgentRunSchema = z.object({
  id, tenantId: id, agent: AgentKeySchema, incidentId: z.string().nullable(), startedAt: iso, durationMs: z.number(),
  outcome: z.enum(["success", "low_confidence", "escalated", "failed"]), summary: z.string(), confidence: z.number(),
  tokens: z.number(), costUsd: z.number(),
});
export type AgentRun = z.infer<typeof AgentRunSchema>;

export const ToolCallSchema = z.object({
  id, tenantId: id, runId: id, tool: z.string(), allowed: z.boolean(), args: z.string(), result: z.string(), ts: iso,
});
export type ToolCall = z.infer<typeof ToolCallSchema>;

export const ResponseActionSchema = z.object({
  id, tenantId: id, incidentId: id, kind: ActionKindSchema, target: z.string(), assetId: z.string().nullable(),
  risk: z.enum(["low", "medium", "high"]), blastRadius: z.string(), reversible: z.boolean(), rollbackPlan: z.string(),
  reason: z.string(), policyMode: PolicyModeSchema, policyRule: z.string(), status: ActionStatusSchema,
  requestedBy: id, requestedAt: iso, expiresAt: iso, requiredApprovals: z.number(), outcomeNote: z.string().nullable(),
  proposedByAgent: AgentKeySchema.nullable(),
});
export type ResponseAction = z.infer<typeof ResponseActionSchema>;

export const ApprovalSchema = z.object({
  id, tenantId: id, actionId: id, approverId: id, decision: z.enum(["approved", "rejected"]), at: iso, note: z.string(),
});
export type Approval = z.infer<typeof ApprovalSchema>;

export const PolicyRuleSchema = z.object({ action: ActionKindSchema, criticality: CriticalitySchema, mode: PolicyModeSchema });
export type PolicyRule = z.infer<typeof PolicyRuleSchema>;
export const PolicySchema = z.object({
  id, tenantId: id, rules: z.array(PolicyRuleSchema),
  history: z.array(z.object({ at: iso, by: id, change: z.string() })),
});
export type Policy = z.infer<typeof PolicySchema>;

export const VulnerabilitySchema = z.object({
  id, tenantId: id, ref: z.string(), title: z.string(), assetId: id, severity: SeveritySchema, riskScore: z.number(),
  detectedAt: iso, status: z.enum(["open", "in_progress", "pending_verification", "verified", "accepted_risk"]),
  description: z.string(), priorityReason: z.string(), remediation: z.array(z.string()), exploited: z.boolean(),
});
export type Vulnerability = z.infer<typeof VulnerabilitySchema>;

export const IndicatorSchema = z.object({
  id, tenantId: id, type: z.enum(["ip", "domain", "hash", "behavior"]), value: z.string(), source: z.string(),
  quality: z.number(), relevance: z.enum(["high", "medium", "low"]), firstSeen: iso, matches: z.array(z.string()),
});
export type Indicator = z.infer<typeof IndicatorSchema>;

export const ReportSchema = z.object({
  id, tenantId: id, kind: z.enum(["executive", "incident", "compliance"]), title: z.string(), createdAt: iso,
  incidentId: z.string().nullable(), periodDays: z.number(),
});
export type Report = z.infer<typeof ReportSchema>;

export const AuditEntrySchema = z.object({
  id, tenantId: z.string().nullable(), ts: iso, actorType: z.enum(["human", "agent", "system"]), actor: z.string(),
  action: z.string(), target: z.string(), outcome: z.enum(["success", "denied", "failed", "pending"]),
  approvalId: z.string().nullable(), detail: z.string(),
});
export type AuditEntry = z.infer<typeof AuditEntrySchema>;

export const NotificationSchema = z.object({
  id, tenantId: z.string().nullable(), userId: z.string().nullable(), ts: iso, title: z.string(), body: z.string(),
  severity: SeveritySchema, read: z.boolean(), href: z.string().nullable(),
});
export type Notification = z.infer<typeof NotificationSchema>;

export const ApiKeySchema = z.object({
  id, tenantId: id, name: z.string(), prefix: z.string(), createdAt: iso, lastUsedAt: iso.nullable(), scope: z.string(), revoked: z.boolean(),
});
export type ApiKey = z.infer<typeof ApiKeySchema>;

export const InvoiceSchema = z.object({
  id, tenantId: id, period: z.string(), amount: z.number(), status: z.enum(["paid", "open", "overdue"]), issuedAt: iso,
});
export type Invoice = z.infer<typeof InvoiceSchema>;

export const UsageRecordSchema = z.object({
  id, tenantId: id, day: z.string(), events: z.number(), storageGb: z.number(), aiTokens: z.number(), aiCostUsd: z.number(),
});
export type UsageRecord = z.infer<typeof UsageRecordSchema>;

export const SupportSessionSchema = z.object({
  id, tenantId: id, adminId: id, reason: z.string(), startedAt: iso, expiresAt: iso, endedAt: iso.nullable(),
});
export type SupportSession = z.infer<typeof SupportSessionSchema>;

export const PlanSchema = z.object({
  id: PlanIdSchema, name: z.string(), priceMonthly: z.number(), eventsPerMonth: z.number(), users: z.number(), integrations: z.number(), retentionDays: z.number(),
});
export type Plan = z.infer<typeof PlanSchema>;
