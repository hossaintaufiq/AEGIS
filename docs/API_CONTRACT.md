# API contract

The frontend never touches data directly. Every screen calls a typed function in `frontend/src/services/`. Today those functions read and write an in-browser store. To connect a real backend, keep these signatures and replace the bodies with HTTP calls. No component changes are needed.

Source of truth for types: `frontend/src/domain/schemas.ts` (Zod). Source of truth for permissions: `frontend/src/domain/permissions.ts`.

## 1. Conventions

**Context.** Every tenant-scoped function takes a `TenantContext` as its first argument. Every platform function takes an `AdminContext`.

```ts
interface TenantContext { tenantId: string; userId: string; role: Role; supportSessionId?: string }
interface AdminContext  { userId: string; role: "super_admin" | "platform_support" }
```

In a real API the context comes from the verified session token, never from the request body. The tenant is taken from the token, and the URL slug is only used to detect a mismatch (see section 3).

**Errors.** Functions throw `ServiceError` with one of these codes. Map them to HTTP status:

| Code | HTTP | Meaning |
| --- | --- | --- |
| `not_found` | 404 | Missing, or belongs to another tenant. The two cases must be indistinguishable. |
| `forbidden` | 403 | The role lacks the permission, the workspace is suspended, or a write was tried in a support session. |
| `invalid` | 422 | Validation failed. The message is safe to show. |
| `conflict` | 409 | For example the requester tried to approve their own action, or a duplicate email. |
| `support_session_expired` | 401 | The support session ended. The client routes to `/session-expired`. |

**Lists** return `{ rows, total, page, pageSize }`. Pages are zero-based. Filters are plain optional fields.

**Time.** All timestamps are ISO 8601 UTC. The demo runs on a simulated clock starting `2026-12-22T09:30:00Z`. A backend uses real time.

**IDs.** Strings with a type prefix (`inc_`, `act_`, `ten_`, ...). Incident display IDs look like `INC-NB-1028`.

## 2. Authentication (`authService`)

| Function | Notes |
| --- | --- |
| `checkCredentials(email, password)` | Step one of password login. Same error for unknown email and wrong password. Suspended tenants cannot sign in. |
| `verifyMfa(userId, code)` | Demo accepts any six digits. A backend verifies TOTP. Returns a `Session`. |
| `ssoSignIn(email)` | Simulated single sign-on. A backend starts an OIDC or SAML flow. |
| `startSupportSession(adminId, tenantId, reason, minutes)` | `minutes` is 15, 30 or 60 and is capped by the platform setting. Reason is at least 10 characters. Writes to both the platform audit and the tenant audit. |
| `endSupportSession()` / `expireSupportSessions()` | Ending is logged. Expiry is checked on every call. |
| `signOut()`, `switchTo(userId)` | `switchTo` exists only for the demo role switcher. A backend has no equivalent. |
| `recordCrossTenantAttempt(role, userId, slug)` | Called when a URL slug does not match the session tenant. Writes a platform audit entry. |

Demo password for every demo account: `demo-password`. Demo accounts are listed in the README.

## 3. Tenant isolation rules a backend must keep

1. The tenant comes from the session, not from a request parameter.
2. A query for another tenant's record returns the same `not_found` as a record that does not exist.
3. A request whose URL names a different tenant than the session returns "access denied" and writes a platform audit entry. It reveals nothing about that tenant.
4. Platform staff have no client-data permissions. Their only route in is a support session: read-only, time-boxed, reason required, visible to the client.
5. Writes inside a support session are rejected, whatever the role.

These rules are covered by `tests/isolation.test.ts`, `tests/admin.test.ts`, and the isolation probe screen at `/admin/isolation`.

## 4. Client workspace services

All take `TenantContext` first. "Perm" is the permission checked.

### Incidents (`incidentService`)
| Function | Perm | Returns |
| --- | --- | --- |
| `list(ctx, filters)` | `incident.read` | Page of rows. Filters: `q`, `severity[]`, `status[]`, `ownerId`, `sort`, `page`. |
| `get(ctx, id)` | `incident.read` | Incident with narrative (each sentence cites evidence IDs), evidence, hypotheses with supporting and contradicting evidence, timeline, affected assets, actions. |
| `setStatus` | `incident.update` | Audited. |
| `assign` | `incident.assign` | Audited. |
| `comment` | `incident.comment` | Audited. |
| `markFalsePositive` | `incident.false_positive` | Reason required. Audited. |
| `requestAction(ctx, incidentId, kind, assetId)` | `action.request` | A `ResponseAction`. Policy decides whether it needs approval and from how many people. |
| `exportReport(ctx, id)` | `incident.read` | Text for download. |

### Approvals (`approvalService`)
| Function | Perm | Notes |
| --- | --- | --- |
| `queue(ctx)` | `incident.read` | Pending actions with the policy rule that applies. |
| `history(ctx)` | `incident.read` | Decided actions. |
| `decide(ctx, actionId, decision, note)` | `action.approve` | Rejects self-approval (`forbidden`), a repeat decision by the same person (`conflict`), an already decided or expired action (`conflict`), and any decision while the kill switch is on (`forbidden`). Needs two distinct approvers when policy says so. A note is required for rejection. |

### Investigation
Reads on events, assets, vulnerabilities, agents, intel, overview and notifications all use `incident.read`.

- `eventService.search(ctx, filters)`, `.get(ctx, id)`
- `assetService.list`, `.get`, `.graph`
- `vulnerabilityService.list`, `.get`, `.setStatus` (`incident.update`)
- `intelService.get(ctx)`
- `agentService.list`, `.get`, `.graph`
- `askService.answer(ctx, questionId, slug)` (`ask.use`): a fixed question set with cited answers. A backend would call an LLM with retrieval, and must keep citations.

### Governance
- `integrationService.list`, `.get`, `.connect`, `.setActionPerm`, `.disconnect` (`integration.read` to read, `integration.manage` to write)
- `policyService.get`, `.setRule`, `.simulate` (`policy.read`), `.setRule` (`policy.edit`), `.setKillSwitch` (`killswitch.toggle`)
- `reportService.list`, `.get`, `.exportCsv` (`report.read`)
- `auditService.list(ctx, filters)`, `.exportCsv`, `.get` (`audit.read`). Entries are append-only. There is no update or delete.
- `teamService.list` (`team.read`), `.invite`, `.setRole`, `.setActive` (`team.manage`)
- `settingsService.get` (`settings.read`), `.update`, `.createApiKey` (secret returned once), `.revokeApiKey`, `.addWebhook`, `.removeWebhook`, `.completeOnboarding` (writes need `settings.edit`)
- `overviewService.get(ctx)`: posture score with its breakdown, counts, trend, funnel. Every number is computed from the other services' data.
- `notificationService.list`, `.markRead`

## 5. Platform services (`adminService`)

All take `AdminContext`. Responses contain metadata and counts only, never incidents, events or evidence.

| Function | Perm | Notes |
| --- | --- | --- |
| `overview`, `usage`, `health`, `audit` | `admin.overview` | Aggregates across all tenants. |
| `clients(ctx, filters)`, `client(ctx, id)` | `admin.clients.read` | Counts, plan, status, integration health names, invoices, support history. |
| `create(ctx, input)` | `admin.clients.create` | Provisions an empty tenant with default agents and policy. Requires a unique name and admin email. |
| `setStatus(ctx, id, status, reason)` | `admin.clients.suspend` | Suspending needs a reason. Blocks sign-in and writes. |
| `setPlan`, `setFlag` | `admin.clients.plan` | Audited. |
| `agentOps`, `templates` | `admin.agents`, `admin.platform.manage` | Fleet statistics, defaults. |
| `billing`, `markPaid` | `admin.billing` | Demo takes no payment. |
| `isolationProbe(ctx, fromId, toId)` | `admin.overview` | Demo only. Runs real tenant services as tenant A against tenant B's IDs and reports each as blocked. Does not need a backend equivalent. |
| `staff`, `inviteStaff`, `setStaffActive`, `updateSettings` | `admin.platform.manage` | Staff addresses must end in `@aegis.example`. |

## 6. Roles

Six roles share one permission matrix in `domain/permissions.ts`:
`super_admin`, `platform_support` (platform) and `client_admin`, `analyst`, `approver`, `auditor` (client).
The UI hides what a role cannot do, and services re-check every call. A backend must enforce the same matrix server-side.

## 7. Replacing the mock

1. Keep `services/*.ts` exports and signatures. Replace bodies with `fetch` calls that send the session token.
2. Map HTTP errors back to `ServiceError` codes (section 1).
3. Remove `latency()` and the store reads in `services/base.ts`.
4. Delete the simulation engine and the isolation probe, or keep them behind a demo flag.
5. Keep `tests/isolation.test.ts` as a contract test and run it against the real API.

See `docs/CLIENT-INTEGRATION.md` for what clients send in (log shippers, SDK, ingestion keys) which is a separate, ingestion-side API.
