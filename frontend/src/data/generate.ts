import { AGENTS, AGENT_ORDER } from "@/config/agents";
import { emptyDb, type Db } from "@/domain/db";
import { evaluatePolicy } from "@/domain/policy";
import type {
  ActionKind, Agent, Asset, AuditEntry, Criticality, Incident, IncidentStatus, Integration, IntegrationKind, Policy, PolicyMode,
  ResponseAction, SecurityEvent, Severity, User, Vulnerability,
} from "@/domain/schemas";
import { DEMO_NOW, minsAfter, minsAgo } from "@/lib/clock";
import { Rng } from "@/lib/prng";
import { BG_EVENT_TYPES, FIRST, LAST, type Profile } from "./profiles";
import { GENERIC_ORDER, TEMPLATES, VULN_TEMPLATES } from "./templates";

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
const SRC: Record<string, string> = { idp: "identity_provider", cloud: "cloud_audit", app: "app_sdk", edge: "edge_waf", host: "host_agent" };
const EXTERNAL_PREFIXES = ["192.0.2", "203.0.113"];
const NOW_MS = Date.parse(DEMO_NOW);

const INTEGRATION_META: Record<IntegrationKind, { name: string; dataTypes: string[]; permissions: string[] }> = {
  aws: { name: "AWS CloudTrail", dataTypes: ["Cloud audit logs", "Resource inventory"], permissions: ["cloudtrail:LookupEvents (read)", "ec2:Describe* (read)"] },
  azure: { name: "Azure Activity Log", dataTypes: ["Activity logs", "Resource inventory"], permissions: ["Reader role (read)", "Monitoring Reader (read)"] },
  gcp: { name: "Google Cloud Audit Logs", dataTypes: ["Audit logs", "Resource inventory"], permissions: ["roles/logging.viewer (read)", "roles/viewer (read)"] },
  okta: { name: "Okta System Log", dataTypes: ["Login events", "Admin changes"], permissions: ["okta.logs.read", "okta.users.read"] },
  auth0: { name: "Auth0 Logs", dataTypes: ["Login events", "Admin changes"], permissions: ["read:logs", "read:users"] },
  entra: { name: "Microsoft Entra ID", dataTypes: ["Sign-in logs", "Directory changes"], permissions: ["AuditLog.Read.All", "Directory.Read.All"] },
  cloudflare: { name: "Cloudflare", dataTypes: ["WAF events", "Firewall events"], permissions: ["Analytics: read", "Firewall: read"] },
  splunk: { name: "Splunk export feed", dataTypes: ["Existing SIEM alerts"], permissions: ["Export feed (read)"] },
  github: { name: "GitHub", dataTypes: ["Audit log", "Secret scanning alerts"], permissions: ["read:audit_log", "security_events: read"] },
  log_shipper: { name: "Log shipper (Fluent Bit)", dataTypes: ["Server logs", "Application logs"], permissions: ["Sends to AEGIS only"] },
  sdk: { name: "SDK ingestion", dataTypes: ["Custom business events"], permissions: ["Ingestion key (write to AEGIS only)"] },
  webhook: { name: "Webhook", dataTypes: ["Custom alerts"], permissions: ["Inbound webhook (write to AEGIS only)"] },
};
const ACTION_CAPABLE: Partial<Record<IntegrationKind, ActionKind[]>> = {
  okta: ["revoke_session"], auth0: ["revoke_session"], entra: ["revoke_session", "disable_account"], cloudflare: ["block_ip"], aws: ["rotate_key", "close_port"],
};

function extIp(rng: Rng): string {
  return `${rng.pick(EXTERNAL_PREFIXES)}.${rng.int(2, 253)}`;
}

function buildPolicy(p: Profile): Policy {
  const crits: Criticality[] = ["low", "medium", "high", "critical"];
  const kinds: ActionKind[] = ["revoke_session", "force_password_reset", "block_ip", "disable_account", "isolate_host", "rotate_key", "close_port", "quarantine_asset"];
  const rules: Policy["rules"] = [];
  for (const action of kinds) {
    for (const criticality of crits) {
      const hi = criticality === "high" || criticality === "critical";
      let mode: PolicyMode;
      if (action === "revoke_session" || action === "force_password_reset") mode = hi ? "one_approver" : "auto";
      else if (action === "block_ip") mode = criticality === "low" ? "auto" : "one_approver";
      else if (action === "disable_account" || action === "isolate_host" || action === "quarantine_asset") mode = hi ? "two_approvers" : "one_approver";
      else mode = criticality === "critical" ? "two_approvers" : "one_approver";
      if (p.strictApprovals && hi && mode !== "auto") mode = "two_approvers";
      if (p.strictApprovals && action === "quarantine_asset" && criticality === "critical") mode = "forbidden";
      rules.push({ action, criticality, mode });
    }
  }
  return {
    id: `pol_${p.prefix}`, tenantId: p.id, rules,
    history: [
      { at: minsAgo(60 * 24 * 40), by: `usr_${p.prefix}1`, change: "Applied the default policy template." },
      { at: minsAgo(60 * 24 * 12), by: `usr_${p.prefix}1`, change: p.strictApprovals ? "Required two approvers for all high and critical actions." : "Set revoke session to automatic on low and medium assets." },
    ],
  };
}

export function generateTenant(p: Profile): Db {
  const db = emptyDb();
  const rng = new Rng(`aegis:${p.id}`);
  const tenant = {
    id: p.id, slug: p.slug, name: p.name, industry: p.industry, domain: p.domain, plan: p.plan, deployment: p.deployment, region: p.region,
    status: p.status, createdAt: minsAgo(p.createdDaysAgo * 1440), renewalAt: minsAgo(-p.renewalDays * 1440), mrr: p.mrr,
    featureFlags: { ask_aegis: true, simulation_lab: true, two_person_approval: p.strictApprovals, siem_export: p.integrations.includes("splunk") },
    onboardingDone: p.onboardingDone, killSwitch: false, retentionDays: p.plan === "enterprise" ? 365 : p.plan === "growth" ? 90 : 14,
    residency: p.region, ssoEnabled: p.plan === "enterprise",
    webhooks: [{ id: `wh_${p.prefix}1`, url: `https://hooks.${p.domain}/aegis`, events: ["incident.created", "action.pending"], active: true }],
    notificationPrefs: { email_critical: true, email_approvals: true, chat_channel: false, weekly_digest: true },
  };
  db.tenants.push(tenant);

  /* Users */
  const roleOrder = ["client_admin", "analyst", "approver", "approver", "auditor", "analyst", "approver", "analyst", "client_admin", "approver"] as const;
  const usedNames = new Set<string>();
  const users: User[] = [];
  for (let i = 0; i < p.counts.users; i++) {
    let first = rng.pick(FIRST), last = rng.pick(LAST);
    while (usedNames.has(first + last)) { first = rng.pick(FIRST); last = rng.pick(LAST); }
    usedNames.add(first + last);
    const role = roleOrder[i % roleOrder.length];
    users.push({
      id: `usr_${p.prefix}${i + 1}`, tenantId: p.id, name: `${first} ${last}`, email: `${first}.${last}@${p.domain}`.toLowerCase(), role, mfa: i !== p.counts.users - 1 || p.counts.users < 5,
      active: true, lastLoginAt: minsAgo(rng.int(5, 3000)), title: role === "client_admin" ? "Head of Security" : role === "analyst" ? "Security Analyst" : role === "approver" ? "Security Lead" : "Compliance Auditor",
    });
  }
  db.users.push(...users);
  const analysts = users.filter((u) => u.role === "analyst" || u.role === "client_admin");
  const approvers = users.filter((u) => u.role === "approver" || u.role === "client_admin");

  /* Assets */
  const assets: Asset[] = [];
  const nAssets = p.counts.assets || p.assetNames.length;
  for (let i = 0; i < (p.counts.assets === 0 ? 0 : nAssets); i++) {
    const base = p.assetNames[i % p.assetNames.length];
    const crit: Criticality = i < Math.ceil(nAssets * 0.18) ? "critical" : i < Math.ceil(nAssets * 0.45) ? "high" : i < Math.ceil(nAssets * 0.75) ? "medium" : "low";
    const type = /db|warehouse|archive|store/.test(base) ? "Database" : /cluster|k8s/.test(base) ? "Cluster" : /api|gateway|service|switch|engine/.test(base) ? "Service" : /bucket|cdn/.test(base) ? "Storage / edge" : "Application";
    assets.push({
      id: `ast_${p.prefix.toLowerCase()}_${pad(i + 1)}`, tenantId: p.id, name: `${base}-${pad(Math.floor(i / p.assetNames.length) + 1)}`, type,
      env: i % 9 === 8 ? "staging" : "production", criticality: crit, ownerId: rng.pick(users).id,
      riskScore: Math.min(98, Math.round((crit === "critical" ? 55 : crit === "high" ? 42 : crit === "medium" ? 28 : 14) + rng.int(0, 38))),
      ip: `198.51.100.${(i % 250) + 2}`, dependsOn: i >= 6 ? [`ast_${p.prefix.toLowerCase()}_${pad((i % 6) + 1)}`] : [],
    });
  }
  db.assets.push(...assets);
  const highAssets = assets.filter((a) => a.criticality === "critical" || a.criticality === "high");

  /* Integrations */
  p.integrations.forEach((kind, i) => {
    const meta = INTEGRATION_META[kind];
    const degraded = (p.status === "degraded" && i === 0) || (p.rich && i === p.integrations.length - 1 && p.slug !== "nodibazar");
    const base = p.rich ? rng.int(800, 3200) : rng.int(60, 400);
    const integ: Integration = {
      id: `int_${p.prefix.toLowerCase()}_${i + 1}`, tenantId: p.id, kind, name: meta.name, status: degraded ? "degraded" : "connected",
      lastEventAt: degraded ? minsAgo(310) : minsAgo(rng.int(1, 12)), volume: Array.from({ length: 14 }, () => Math.round(base * (0.7 + rng.next() * 0.6))),
      dataTypes: meta.dataTypes, permissions: meta.permissions,
      actionPerms: Object.fromEntries((ACTION_CAPABLE[kind] ?? []).map((a) => [a, p.rich && a === "revoke_session"])),
      errors: degraded ? [{ at: minsAgo(305), message: "Upstream API returned 429 (rate limited). Backing off." }, { at: minsAgo(180), message: "Retry failed: connection timed out." }] : [],
    };
    db.integrations.push(integ);
  });

  /* Policy */
  const policy = buildPolicy(p);
  db.policies.push(policy);

  /* Agents */
  const runsPerAgent: Record<string, number> = {};
  const incidents: Incident[] = [];
  const events: SecurityEvent[] = [];
  const attackerIps = Array.from({ length: 8 }, () => extIp(rng));
  const identities = Array.from({ length: 24 }, () => `${rng.pick(FIRST)}.${rng.pick(LAST)}@mail.example`.toLowerCase());
  const rawFor = (type: string, actor: string, ip: string, outcome: string, ts: string, rr: Rng): Record<string, unknown> => ({
    event: type, actor_email: actor, source_ip: ip, outcome, timestamp: ts,
    user_agent: rr.pick(["Mozilla/5.0 (Windows NT 10.0) Chrome/130", "Mozilla/5.0 (Macintosh) Safari/18", "okhttp/4.12", "python-requests/2.32"]),
    session_token: `tok_${rr.int(100000, 999999)}${rr.int(100000, 999999)}`, phone: `+44 7700 900${rr.int(100, 999)}`, card_last4: rr.pick(["4242", "1881", "0005"]),
  });

  /* Background events */
  const bg = BG_EVENT_TYPES.default;
  const totalW = bg.reduce((a, b) => a + b.weight, 0);
  for (let i = 0; i < p.counts.events; i++) {
    let r = rng.next() * totalW;
    const t = bg.find((x) => (r -= x.weight) <= 0) ?? bg[0];
    const ts = minsAgo(rng.int(1, 43000));
    const actor = rng.chance(0.7) ? rng.pick(identities) : rng.pick(users).email;
    const ip = rng.chance(0.6) ? extIp(rng) : (assets.length ? rng.pick(assets).ip : "198.51.100.10");
    const sev: Severity = t.type === "login_failed" || t.type === "waf_block" ? "low" : "info";
    events.push({
      id: `evt_${p.prefix}b${i}`, tenantId: p.id, ts, source: SRC[t.source], type: t.type, actor, assetId: assets.length ? rng.pick(assets).id : null, ip, severity: sev,
      outcome: t.type === "login_failed" || t.type === "waf_block" ? "failure" : "success", raw: rawFor(t.type, actor, ip, "ok", ts, rng),
    });
  }

  /* Incidents */
  const N = assets.length === 0 ? 0 : p.counts.incidents;
  const STATUS_BY_INDEX: IncidentStatus[] = ["awaiting_approval", "investigating", "new", "awaiting_approval", "triaging", "contained", "investigating", "new"];
  const FP_REASONS = ["Traffic came from the marketing campaign launched that morning.", "Source confirmed as an internal vulnerability scanner.", "The identity was traveling and used a corporate VPN.", "A scheduled batch job explains the volume."];
  const COMMENTS = ["Taking this one. Pulling identity logs now.", "Confirmed with the account owner, they did not make this change.", "Waiting on the approver for containment.", "Looks consistent with the pattern from last week."];
  const planned: { inc: Incident; tplKey: string }[] = [];
  for (let i = 0; i < N; i++) {
    const FORCED: Record<number, string> = { 10: "leaked_key", 12: "policy_violation", 15: "port_scan", 18: "misconfig", 20: "malware_indicator" };
    const generic = GENERIC_ORDER[(i * 5 + rng.int(0, 3)) % GENERIC_ORDER.length];
    const tplKey = i < p.scripted.length ? p.scripted[i] : p.rich && FORCED[i] ? FORCED[i] : generic;
    const tpl = TEMPLATES[tplKey];
    const status: IncidentStatus = i < STATUS_BY_INDEX.length && i < N ? STATUS_BY_INDEX[i] : i % 7 === 3 ? "false_positive" : "resolved";
    const created = i < 4 ? 35 + i * 90 + rng.int(0, 40) : i < 8 ? 800 + (i - 4) * 700 + rng.int(0, 120) : 900 + Math.floor((i - 8) * (41000 / Math.max(1, N - 8))) + rng.int(0, 200);
    const createdAt = minsAgo(created);
    const pool = status === "awaiting_approval" && highAssets.length ? highAssets : assets;
    const asset = tplKey === "privilege_escalation" && status === "awaiting_approval" ? (assets.find((a) => a.criticality === "critical") ?? rng.pick(pool)) : rng.pick(pool);
    const ip = rng.pick(attackerIps);
    const identity = tplKey === "privilege_escalation" ? rng.pick(users).email : rng.pick(identities);
    const fill = (s: string) => s.replace(/\{asset\}/g, asset.name).replace(/\{identity\}/g, identity).replace(/\{ip\}/g, ip).replace(/\{txn\}/g, p.txn);
    const uncertain = i === 6 || (N <= 6 && N >= 3 && i === N - 2);
    const incId = `INC-${p.prefix}-${1000 + N - i}`;

    /* Events + detection */
    const evIds: string[][] = [];
    let offset = 25;
    tpl.steps.forEach((s, si) => {
      const ids: string[] = [];
      for (let k = 0; k < s.count; k++) {
        const ts = minsAfter(createdAt, -(offset - (k * 8) / s.count));
        const id = `evt_${p.prefix}i${i}_${si}_${k}`;
        events.push({ id, tenantId: p.id, ts: Date.parse(ts) > NOW_MS ? minsAgo(1) : ts, source: SRC[s.source], type: s.type, actor: identity, assetId: asset.id, ip, severity: s.severity, outcome: s.outcome, raw: rawFor(s.type, identity, ip, s.outcome, ts, rng) });
        ids.push(id);
      }
      evIds.push(ids);
      offset -= 9;
    });
    const allEv = evIds.flat();
    const detId = `det_${p.prefix}${i}`;
    const confidence = uncertain ? rng.int(41, 55) : rng.int(66, 96);
    db.detections.push({ id: detId, tenantId: p.id, ts: createdAt, rule: tpl.rule, severity: tpl.severity, confidence, eventIds: allEv, incidentId: incId, agent: "sentinel" });

    /* Evidence */
    const evidenceIds: string[] = [];
    tpl.evidence.forEach((e, k) => {
      const id = `evd_${p.prefix}${i}_${k}`;
      evidenceIds.push(id);
      db.evidence.push({ id, tenantId: p.id, incidentId: incId, kind: fill(e.kind), summary: fill(e.summary), eventIds: (evIds[e.step] ?? []).slice(0, 5), assetId: asset.id, source: k === 0 ? "sentinel" : "investigator", ts: createdAt, confidence: Math.max(35, confidence - k * 3) });
    });
    const oracleId = `evd_${p.prefix}${i}_ti`;
    evidenceIds.push(oracleId);
    db.evidence.push({ id: oracleId, tenantId: p.id, incidentId: incId, kind: "Threat intelligence", summary: `${ip} appears in a simulated reputation feed (medium source quality). Fictional demo intelligence.`, eventIds: allEv.slice(0, 1), assetId: null, source: "oracle", ts: createdAt, confidence: 58 });

    tpl.hyps.forEach((h, k) => {
      db.hypotheses.push({ id: `hyp_${p.prefix}${i}_${k}`, tenantId: p.id, incidentId: incId, title: fill(h.title), likelihood: h.verdict === "leading" ? rng.int(70, 90) : h.verdict === "plausible" ? rng.int(25, 55) : rng.int(3, 15), supporting: h.support.map((x) => evidenceIds[x]).filter(Boolean), contradicting: h.contra.map((x) => evidenceIds[x]).filter(Boolean), verdict: h.verdict });
    });

    const narrative = tpl.claims.map((c) => ({ text: fill(c.text), evidenceIds: c.ev.map((x) => evidenceIds[x]).filter(Boolean) }));
    const owner = status === "new" ? null : rng.pick(analysts).id;
    const fpReason = status === "false_positive" ? FP_REASONS[i % FP_REASONS.length] : null;
    if (fpReason) narrative.push({ text: `Closed as a false positive: ${fpReason}`, evidenceIds: [oracleId] });
    const updated = minsAfter(createdAt, status === "resolved" || status === "false_positive" ? 180 : 20);
    const inc: Incident = {
      id: incId, tenantId: p.id, title: fill(tpl.title), category: tpl.category, severity: tpl.severity, status, confidence, uncertainty: fill(tpl.uncertainty),
      ownerId: owner, createdAt, updatedAt: Date.parse(updated) > NOW_MS ? DEMO_NOW : updated, summary: fill(tpl.summary), narrative, assetIds: [asset.id], identities: [identity],
      detectionIds: [detId], relatedIds: [], comments: owner && status !== "new" ? [{ id: `cmt_${p.prefix}${i}_0`, authorId: owner, at: minsAfter(createdAt, 12), text: COMMENTS[i % COMMENTS.length] }] : [],
      falsePositiveReason: fpReason, escalatedUncertain: uncertain, scenario: null, ips: [ip],
    };
    incidents.push(inc);
    planned.push({ inc, tplKey });

    /* Actions and approvals */
    const kind = tpl.actions[0];
    const actionable = status !== "new" && status !== "false_positive";
    if (actionable) {
      const decision = evaluatePolicy(policy, kind, asset.criticality);
      let aStatus: ResponseAction["status"];
      if (status === "awaiting_approval") aStatus = decision.requiredApprovals === 0 ? "executed" : "pending_approval";
      else if (status === "contained" || status === "resolved") aStatus = "executed";
      else aStatus = "proposed";
      if (p.rich && i === 9) aStatus = "rejected";
      if (p.rich && i === 11) aStatus = "failed_rolled_back";
      const requester = rng.pick(analysts.filter((u) => u.role === "analyst").concat(analysts[0]));
      const requestedAt = minsAfter(createdAt, 10);
      const aid = `act_${p.prefix}${i}`;
      const action: ResponseAction = {
        id: aid, tenantId: p.id, incidentId: incId, kind, target: kind === "block_ip" || kind === "close_port" ? ip : kind === "rotate_key" || kind === "isolate_host" || kind === "quarantine_asset" ? asset.name : identity, assetId: asset.id,
        risk: kind === "block_ip" || kind === "revoke_session" ? "low" : kind === "disable_account" || kind === "isolate_host" ? "high" : "medium",
        blastRadius: kind === "block_ip" ? "One source address. Legitimate users behind a shared address could be affected." : kind === "isolate_host" ? `${asset.name} and any service that depends on it.` : kind === "close_port" ? `Remote administration of ${asset.name}.` : "One identity. Their active sessions end.",
        reversible: kind !== "rotate_key", rollbackPlan: kind === "rotate_key" ? "The previous key is retained for 15 minutes, then destroyed. Re-issue a new key to roll forward." : "Undo from the incident page. The change is reversed within one minute.",
        reason: fill(tpl.summary), policyMode: decision.mode, policyRule: decision.rule, status: aStatus, requestedBy: requester.id, requestedAt, expiresAt: minsAfter(requestedAt, 24 * 60),
        requiredApprovals: decision.requiredApprovals, outcomeNote: aStatus === "failed_rolled_back" ? "The change failed verification: the target was unreachable. It was rolled back automatically and the incident returned for analyst review." : aStatus === "rejected" ? "Rejected by the approver: the account owner confirmed the activity." : null,
        proposedByAgent: "guardian",
      };
      db.actions.push(action);
      const pool = approvers.filter((u) => u.id !== requester.id);
      if (aStatus === "executed" || aStatus === "failed_rolled_back") {
        for (let k = 0; k < decision.requiredApprovals; k++) db.approvals.push({ id: `apr_${p.prefix}${i}_${k}`, tenantId: p.id, actionId: aid, approverId: pool[k % pool.length].id, decision: "approved", at: minsAfter(requestedAt, 6 + k * 4), note: "Reviewed the evidence. Approved." });
      } else if (aStatus === "rejected") {
        db.approvals.push({ id: `apr_${p.prefix}${i}_0`, tenantId: p.id, actionId: aid, approverId: pool[0].id, decision: "rejected", at: minsAfter(requestedAt, 9), note: "Owner confirmed this was them." });
      } else if (aStatus === "pending_approval" && decision.requiredApprovals === 2 && i === 3) {
        db.approvals.push({ id: `apr_${p.prefix}${i}_0`, tenantId: p.id, actionId: aid, approverId: pool[0].id, decision: "approved", at: minsAfter(requestedAt, 14), note: "First approval. Needs a second approver." });
      }
      /* Audit trail for the action */
      db.audit.push({ id: `aud_${p.prefix}a${i}`, tenantId: p.id, ts: requestedAt, actorType: "agent", actor: "Guardian", action: "Proposed action", target: `${aid} (${kind})`, outcome: "success", approvalId: null, detail: `${decision.explanation}` });
      if (aStatus === "executed") db.audit.push({ id: `aud_${p.prefix}x${i}`, tenantId: p.id, ts: minsAfter(requestedAt, 12), actorType: "agent", actor: "Guardian", action: "Executed action", target: `${aid} (${kind})`, outcome: "success", approvalId: decision.requiredApprovals ? `apr_${p.prefix}${i}_0` : null, detail: decision.requiredApprovals ? "Executed after required approvals." : "Executed automatically under policy." });
      if (aStatus === "failed_rolled_back") db.audit.push({ id: `aud_${p.prefix}x${i}`, tenantId: p.id, ts: minsAfter(requestedAt, 13), actorType: "system", actor: "Recovery", action: "Action failed and was rolled back", target: `${aid} (${kind})`, outcome: "failed", approvalId: null, detail: action.outcomeNote ?? "" });
      if (aStatus === "rejected") db.audit.push({ id: `aud_${p.prefix}x${i}`, tenantId: p.id, ts: minsAfter(requestedAt, 9), actorType: "human", actor: pool[0].name, action: "Rejected action", target: `${aid} (${kind})`, outcome: "denied", approvalId: `apr_${p.prefix}${i}_0`, detail: "Owner confirmed this was them." });
    }
    db.audit.push({ id: `aud_${p.prefix}d${i}`, tenantId: p.id, ts: createdAt, actorType: "agent", actor: "Sentinel", action: "Created detection", target: incId, outcome: "success", approvalId: null, detail: tpl.rule });

    /* Agent runs and tool calls */
    const runs: { agent: keyof typeof AGENTS; summary: string; conf: number; outcome: "success" | "low_confidence" | "escalated" | "failed" }[] = [
      { agent: "sentinel", summary: `Detected: ${tpl.rule}`, conf: confidence, outcome: "success" },
      { agent: "oracle", summary: `Enriched ${ip}. Reputation: medium quality, simulated feed.`, conf: 58, outcome: "success" },
      { agent: "investigator", summary: uncertain ? "Evidence is mixed. Escalated to a human analyst." : "Correlated events into a timeline.", conf: confidence, outcome: uncertain ? "escalated" : "success" },
    ];
    if (actionable) runs.push({ agent: "guardian", summary: `Proposed ${kind.replace(/_/g, " ")} for review.`, conf: Math.max(50, confidence - 8), outcome: p.rich && i === 11 ? "failed" : "success" });
    if (status === "resolved") runs.push({ agent: "recovery", summary: "Verified the outcome and confirmed normal activity.", conf: 90, outcome: "success" });
    runs.forEach((r, k) => {
      const runId = `run_${p.prefix}${i}_${k}`;
      runsPerAgent[r.agent] = (runsPerAgent[r.agent] ?? 0) + 1;
      const tokens = rng.int(1800, 9000);
      db.agentRuns.push({ id: runId, tenantId: p.id, agent: r.agent, incidentId: incId, startedAt: minsAfter(createdAt, k * 2), durationMs: rng.int(900, 8200), outcome: r.outcome, summary: r.summary, confidence: r.conf, tokens, costUsd: Math.round(tokens * 0.000012 * 1000) / 1000 });
      AGENTS[r.agent].tools.slice(0, 2).forEach((tool, t) => {
        db.toolCalls.push({ id: `tc_${p.prefix}${i}_${k}_${t}`, tenantId: p.id, runId, tool, allowed: true, args: `incident=${incId}`, result: "ok", ts: minsAfter(createdAt, k * 2) });
      });
      if (r.agent === "guardian" && actionable) {
        db.toolCalls.push({ id: `tc_${p.prefix}${i}_${k}_x`, tenantId: p.id, runId, tool: "execute_action", allowed: false, args: `action=act_${p.prefix}${i}`, result: "Denied: the policy requires human approval. The agent cannot execute.", ts: minsAfter(createdAt, k * 2) });
      }
    });
  }

  /* Related incidents */
  incidents.forEach((a, ai) => {
    a.relatedIds = incidents.filter((b, bi) => bi !== ai && (b.assetIds[0] === a.assetIds[0] || b.ips[0] === a.ips[0] || (b.category === a.category && Math.abs(bi - ai) < 6))).slice(0, 3).map((b) => b.id);
  });
  db.incidents.push(...incidents);
  db.events.push(...events);

  /* Vulnerabilities */
  for (let i = 0; i < p.counts.vulns && assets.length; i++) {
    const t = VULN_TEMPLATES[(i * 7 + p.prefix.charCodeAt(0)) % VULN_TEMPLATES.length];
    const asset = rng.pick(assets);
    const r = rng.next();
    const status: Vulnerability["status"] = r < 0.4 ? "open" : r < 0.65 ? "in_progress" : r < 0.77 ? "pending_verification" : r < 0.95 ? "verified" : "accepted_risk";
    const sevBoost = asset.criticality === "critical" && t.severity === "high" && i % 3 === 0;
    const severity: Severity = sevBoost ? "critical" : t.severity;
    db.vulnerabilities.push({
      id: `vul_${p.prefix.toLowerCase()}_${pad(i + 1, 3)}`, tenantId: p.id, ref: `DV-2026-${p.prefix}-${pad(i + 1, 4)}`, title: t.title, assetId: asset.id, severity,
      riskScore: Math.round((severity === "critical" ? 9 : severity === "high" ? 7.4 : severity === "medium" ? 5 : 2.6) * 10 + rng.int(-6, 6)) / 10, detectedAt: minsAgo(rng.int(60, 60 * 24 * 60)), status, description: t.description,
      priorityReason: `${asset.criticality} criticality asset (${asset.name}), ${t.exploited ? "exploitation observed in simulated threat intelligence" : "no known exploitation"}, ${asset.env} environment.`,
      remediation: t.remediation, exploited: t.exploited,
    });
  }

  /* Indicators */
  attackerIps.forEach((ip, i) => {
    const matches = incidents.filter((inc) => inc.ips[0] === ip).map((inc) => inc.id);
    if (!matches.length) return;
    db.indicators.push({ id: `ind_${p.prefix}${i}`, tenantId: p.id, type: "ip", value: ip, source: i % 2 ? "Demo Feed Beta" : "Demo Feed Alpha", quality: rng.int(48, 92), relevance: matches.length > 2 ? "high" : matches.length > 1 ? "medium" : "low", firstSeen: minsAgo(rng.int(600, 30000)), matches });
  });
  if (p.rich) {
    db.indicators.push({ id: `ind_${p.prefix}d1`, tenantId: p.id, type: "domain", value: "cdn-update-check.example", source: "Demo Feed Alpha", quality: 71, relevance: "medium", firstSeen: minsAgo(9000), matches: [] });
    db.indicators.push({ id: `ind_${p.prefix}h1`, tenantId: p.id, type: "hash", value: "sha256:9f2c4e1a7b…e41a (fictional)", source: "Demo Feed Beta", quality: 55, relevance: "low", firstSeen: minsAgo(20000), matches: [] });
    db.indicators.push({ id: `ind_${p.prefix}b1`, tenantId: p.id, type: "behavior", value: "Token reuse across two networks within 90 seconds", source: "AEGIS behavioral library", quality: 84, relevance: "high", firstSeen: minsAgo(40000), matches: incidents.slice(0, 2).map((x) => x.id) });
  }

  /* Agents */
  AGENT_ORDER.forEach((key) => {
    const meta = AGENTS[key];
    const degraded = p.status === "degraded" && key === "oracle";
    db.agents.push({
      id: `agt_${p.prefix}_${key}`, tenantId: p.id, key, status: degraded ? "degraded" : key === "sentinel" || key === "command" ? "working" : key === "recovery" ? "idle" : rng.pick(["idle", "working", "waiting"]),
      currentTask: degraded ? "Threat feed unreachable, serving cached intelligence" : key === "sentinel" ? "Scoring the live event stream" : key === "command" ? "Coordinating open incidents" : key === "pathfinder" ? "Refreshing asset relationships" : key === "vulncore" ? "Reassessing open vulnerabilities" : key === "investigator" ? "Waiting for the next assigned incident" : key === "guardian" ? "Watching pending approvals" : key === "recovery" ? "Idle" : "Standing by",
      version: key === "sentinel" ? "2.5.0" : "2.4.1", successRate: Math.round((0.9 + rng.next() * 0.09) * 1000) / 1000, latencyMs: rng.int(420, 2600), costUsd: Math.round((rng.int(900, 9500) / 100) * 100) / 100, runs: runsPerAgent[key] ?? 0, queueDepth: rng.int(0, 6),
      permissions: meta.permissions, tools: meta.tools, lastActiveAt: minsAgo(rng.int(0, 25)),
    } satisfies Agent);
  });

  /* Reports */
  const resolved = incidents.filter((x) => x.status === "resolved").slice(0, 2);
  if (p.counts.incidents > 0) {
    db.reports.push({ id: `rep_${p.prefix}1`, tenantId: p.id, kind: "executive", title: "Executive summary, last 7 days", createdAt: minsAgo(60), incidentId: null, periodDays: 7 });
    db.reports.push({ id: `rep_${p.prefix}2`, tenantId: p.id, kind: "executive", title: "Executive summary, last 30 days", createdAt: minsAgo(60 * 24 * 2), incidentId: null, periodDays: 30 });
    db.reports.push({ id: `rep_${p.prefix}3`, tenantId: p.id, kind: "compliance", title: p.industry === "Banking" ? "Access control evidence (quarterly)" : "Security monitoring evidence, last 30 days", createdAt: minsAgo(60 * 24 * 3), incidentId: null, periodDays: 30 });
    resolved.forEach((inc, k) => db.reports.push({ id: `rep_${p.prefix}i${k}`, tenantId: p.id, kind: "incident", title: `Incident report: ${inc.id}`, createdAt: minsAgo(60 * 24 * (4 + k)), incidentId: inc.id, periodDays: 0 }));
  }

  /* Notifications */
  db.actions.filter((a) => a.status === "pending_approval").forEach((a, k) => {
    approvers.forEach((u) => db.notifications.push({ id: `ntf_${p.prefix}${k}_${u.id}`, tenantId: p.id, userId: u.id, ts: a.requestedAt, title: "Approval needed", body: `${a.kind.replace(/_/g, " ")} on ${a.target}`, severity: "high", read: false, href: `/t/${p.slug}/approvals` }));
  });
  incidents.filter((x) => x.severity === "critical" && x.status !== "resolved").slice(0, 2).forEach((inc, k) => db.notifications.push({ id: `ntf_${p.prefix}c${k}`, tenantId: p.id, userId: null, ts: inc.createdAt, title: "Critical incident", body: inc.title, severity: "critical", read: false, href: `/t/${p.slug}/incidents/${inc.id}` }));

  /* Keys, billing, usage */
  db.apiKeys.push({ id: `key_${p.prefix}1`, tenantId: p.id, name: "Production ingestion", prefix: `ak_live_${p.prefix.toLowerCase()}7x`, createdAt: minsAgo(60 * 24 * 60), lastUsedAt: minsAgo(2), scope: "ingest:write", revoked: false });
  if (p.rich) db.apiKeys.push({ id: `key_${p.prefix}2`, tenantId: p.id, name: "Staging ingestion", prefix: `ak_test_${p.prefix.toLowerCase()}2m`, createdAt: minsAgo(60 * 24 * 100), lastUsedAt: minsAgo(60 * 20), scope: "ingest:write", revoked: false });
  if (p.plan !== "trial" && p.status !== "onboarding") {
    for (let m = 0; m < 6; m++) {
      const overdue = p.status === "overdue" && m < 2;
      db.invoices.push({ id: `inv_${p.prefix}${6 - m}`, tenantId: p.id, period: new Date(Date.parse(DEMO_NOW) - m * 30 * 86400000).toISOString().slice(0, 7), amount: p.mrr || 2400, status: overdue ? (m === 0 ? "open" : "overdue") : "paid", issuedAt: minsAgo(m * 30 * 1440 + 600) });
    }
  }
  if (p.counts.events > 0) {
    const scale = p.rich ? 62000 : 3200;
    for (let d = 29; d >= 0; d--) {
      const ev = Math.round(scale * (0.75 + rng.next() * 0.5));
      db.usage.push({ id: `use_${p.prefix}${d}`, tenantId: p.id, day: new Date(Date.parse(DEMO_NOW) - d * 86400000).toISOString().slice(0, 10), events: ev, storageGb: Math.round((ev / 9000) * 10) / 10, aiTokens: Math.round(ev * 14), aiCostUsd: Math.round(ev * 14 * 0.0000028 * 100) / 100 });
    }
  }

  /* Config audit */
  const admin = users[0];
  const cfg: AuditEntry[] = [
    { id: `aud_${p.prefix}c1`, tenantId: p.id, ts: minsAgo(60 * 24 * 12), actorType: "human", actor: admin.name, action: "Changed policy", target: "Approval policy", outcome: "success", approvalId: null, detail: policy.history[1].change },
    { id: `aud_${p.prefix}c2`, tenantId: p.id, ts: minsAgo(60 * 24 * 20), actorType: "human", actor: admin.name, action: "Connected integration", target: db.integrations[0]?.name ?? "Integration", outcome: "success", approvalId: null, detail: "Read-only access granted." },
    { id: `aud_${p.prefix}c3`, tenantId: p.id, ts: minsAgo(60 * 24 * 25), actorType: "human", actor: admin.name, action: "Invited user", target: users[1]?.email ?? "", outcome: "success", approvalId: null, detail: "Role: Security Analyst." },
  ];
  db.audit.push(...cfg);

  db.audit.sort((a, b) => b.ts.localeCompare(a.ts));
  db.events.sort((a, b) => b.ts.localeCompare(a.ts));
  db.incidents.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return db;
}
