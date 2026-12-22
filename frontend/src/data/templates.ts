import type { ActionKind, Severity } from "@/domain/schemas";

/** Tokens: {asset} {identity} {ip} {txn}. Filled per incident by the generator. */
export interface IncidentTemplate {
  key: string;
  category: string;
  severity: Severity;
  title: string;
  summary: string;
  uncertainty: string;
  steps: { type: string; count: number; outcome: string; severity: Severity; source: "idp" | "cloud" | "app" | "edge" | "host" }[];
  evidence: { kind: string; summary: string; step: number }[];
  claims: { text: string; ev: number[] }[];
  hyps: { title: string; verdict: "leading" | "plausible" | "ruled_out"; support: number[]; contra: number[] }[];
  actions: ActionKind[];
  rule: string;
}

export const TEMPLATES: Record<string, IncidentTemplate> = {
  credential_stuffing: {
    key: "credential_stuffing", category: "Credential abuse", severity: "high",
    title: "Credential stuffing and account takeover on {asset}",
    summary: "A burst of failed logins from {ip} was followed by a successful login for {identity} from a new device and an email change.",
    uncertainty: "Cannot confirm the identity of the person behind the new device. No data access beyond the account profile has been observed.",
    steps: [
      { type: "login_failed", count: 26, outcome: "failure", severity: "medium", source: "idp" },
      { type: "login_success_new_device", count: 1, outcome: "success", severity: "high", source: "idp" },
      { type: "email_changed", count: 1, outcome: "success", severity: "high", source: "app" },
    ],
    evidence: [
      { kind: "Authentication burst", summary: "26 failed logins against {asset} from {ip} in six minutes across many accounts.", step: 0 },
      { kind: "New device login", summary: "{identity} authenticated successfully from a device never seen for this account.", step: 1 },
      { kind: "Account change", summary: "The email address on {identity} was changed minutes after the new-device login.", step: 2 },
    ],
    claims: [
      { text: "Many accounts were tried from one address in a short window, which matches credential stuffing.", ev: [0] },
      { text: "One account succeeded from a device never seen before.", ev: [1] },
      { text: "The email address was changed shortly after, a common account takeover step.", ev: [2] },
    ],
    hyps: [
      { title: "Account takeover through reused credentials", verdict: "leading", support: [0, 1, 2], contra: [] },
      { title: "Legitimate customer on a new device", verdict: "ruled_out", support: [1], contra: [0, 2] },
      { title: "Password spraying with no successful compromise", verdict: "plausible", support: [0], contra: [1, 2] },
    ],
    actions: ["revoke_session", "force_password_reset"], rule: "Auth anomaly: failure burst then success",
  },
  impossible_travel: {
    key: "impossible_travel", category: "Credential abuse", severity: "medium",
    title: "Impossible travel for {identity}",
    summary: "{identity} signed in from two distant networks within minutes.",
    uncertainty: "A corporate VPN could explain the second location. VPN egress addresses were not available.",
    steps: [
      { type: "login_success", count: 1, outcome: "success", severity: "low", source: "idp" },
      { type: "login_success_new_location", count: 1, outcome: "success", severity: "medium", source: "idp" },
    ],
    evidence: [
      { kind: "First sign-in", summary: "{identity} signed in from the usual network.", step: 0 },
      { kind: "Second sign-in", summary: "Eleven minutes later the same account signed in from {ip}, a network on another continent.", step: 1 },
    ],
    claims: [
      { text: "The same account appeared in two distant places within minutes.", ev: [0, 1] },
    ],
    hyps: [
      { title: "Session or token theft", verdict: "plausible", support: [1], contra: [] },
      { title: "VPN or proxy egress", verdict: "plausible", support: [], contra: [1] },
    ],
    actions: ["revoke_session"], rule: "Impossible travel",
  },
  privilege_escalation: {
    key: "privilege_escalation", category: "Privilege escalation", severity: "critical",
    title: "Unusual administrator grant on {asset}",
    summary: "{identity} was granted administrator rights outside any change window, followed by access to sensitive data stores.",
    uncertainty: "The approving ticket could not be located; it may exist in a system AEGIS does not read.",
    steps: [
      { type: "role_granted_admin", count: 1, outcome: "success", severity: "critical", source: "cloud" },
      { type: "privileged_api_call", count: 6, outcome: "success", severity: "high", source: "cloud" },
    ],
    evidence: [
      { kind: "Role change", summary: "{identity} was added to an administrator role on {asset} with no matching change ticket.", step: 0 },
      { kind: "Privileged activity", summary: "Six privileged API calls followed within ten minutes, from {ip}.", step: 1 },
    ],
    claims: [
      { text: "An administrator grant occurred with no approved change on record.", ev: [0] },
      { text: "The new rights were used immediately and repeatedly.", ev: [1] },
    ],
    hyps: [
      { title: "Compromised identity abusing granted rights", verdict: "leading", support: [0, 1], contra: [] },
      { title: "Unrecorded emergency change", verdict: "plausible", support: [], contra: [0] },
    ],
    actions: ["disable_account", "revoke_session"], rule: "Privilege grant outside change window",
  },
  suspicious_payout: {
    key: "suspicious_payout", category: "Fraud signal", severity: "high",
    title: "Suspicious high-value {txn} from {identity}",
    summary: "A {txn} far above this account's history was issued shortly after a profile change.",
    uncertainty: "The amount is high but within the account's permitted limit. Intent cannot be confirmed from events alone.",
    steps: [
      { type: "profile_changed", count: 1, outcome: "success", severity: "medium", source: "app" },
      { type: "high_value_txn", count: 1, outcome: "success", severity: "high", source: "app" },
    ],
    evidence: [
      { kind: "Profile change", summary: "Payout details on {identity} changed shortly before the {txn}.", step: 0 },
      { kind: "High-value {txn}", summary: "A {txn} at roughly twelve times the account's average was issued from {ip}.", step: 1 },
    ],
    claims: [
      { text: "Payout details changed shortly before a large {txn}.", ev: [0, 1] },
    ],
    hyps: [
      { title: "Account takeover followed by cash-out", verdict: "leading", support: [0, 1], contra: [] },
      { title: "Genuine one-off large {txn}", verdict: "plausible", support: [], contra: [0] },
    ],
    actions: ["revoke_session", "disable_account"], rule: "High-value transaction after profile change",
  },
  data_export: {
    key: "data_export", category: "Data exfiltration", severity: "high",
    title: "Anomalous bulk data export on {asset}",
    summary: "{identity} exported far more records than usual in a single session.",
    uncertainty: "A scheduled reporting job could explain the volume. The job schedule was not available to AEGIS.",
    steps: [
      { type: "bulk_export", count: 4, outcome: "success", severity: "high", source: "app" },
    ],
    evidence: [
      { kind: "Export volume", summary: "Four exports from {asset} totalling about 30 times {identity}'s daily average.", step: 0 },
    ],
    claims: [
      { text: "Export volume was far above this identity's baseline.", ev: [0] },
    ],
    hyps: [
      { title: "Data theft by a compromised identity", verdict: "plausible", support: [0], contra: [] },
      { title: "Scheduled reporting job", verdict: "plausible", support: [], contra: [0] },
    ],
    actions: ["revoke_session", "disable_account"], rule: "Bulk export above baseline",
  },
  exposed_service: {
    key: "exposed_service", category: "Exposure", severity: "high",
    title: "Vulnerable service exposed on {asset}",
    summary: "A service with a known weakness became reachable from the internet on {asset}.",
    uncertainty: "No exploitation attempts observed yet. Exposure window is estimated from the first scan hit.",
    steps: [
      { type: "port_opened", count: 1, outcome: "success", severity: "high", source: "cloud" },
      { type: "external_probe", count: 8, outcome: "success", severity: "medium", source: "edge" },
    ],
    evidence: [
      { kind: "Configuration change", summary: "A rule opened an administrative port on {asset} to the internet.", step: 0 },
      { kind: "External probes", summary: "Eight probes from {ip} reached the service within the hour.", step: 1 },
    ],
    claims: [
      { text: "A change exposed an administrative service to the internet.", ev: [0] },
      { text: "External scanners found it quickly.", ev: [1] },
    ],
    hyps: [
      { title: "Accidental exposure by a recent change", verdict: "leading", support: [0, 1], contra: [] },
      { title: "Intentional temporary access", verdict: "ruled_out", support: [], contra: [0] },
    ],
    actions: ["close_port"], rule: "Admin port exposed to internet",
  },
  leaked_key: {
    key: "leaked_key", category: "Credential exposure", severity: "critical",
    title: "Access key exposed in a public repository ({asset})",
    summary: "A cloud access key tied to {asset} appeared in a public code repository and was used from {ip}.",
    uncertainty: "The key was used, but only for read calls so far. Whether data was copied is unknown.",
    steps: [
      { type: "key_published", count: 1, outcome: "success", severity: "high", source: "cloud" },
      { type: "key_used_external", count: 5, outcome: "success", severity: "critical", source: "cloud" },
    ],
    evidence: [
      { kind: "Key exposure", summary: "A key owned by {asset} matched a secret found in a public repository.", step: 0 },
      { kind: "External use", summary: "The key was used five times from {ip}, an address never seen before.", step: 1 },
    ],
    claims: [
      { text: "The key was found in public code.", ev: [0] },
      { text: "It was then used from an unfamiliar address.", ev: [1] },
    ],
    hyps: [
      { title: "Key harvested and used by a third party", verdict: "leading", support: [0, 1], contra: [] },
      { title: "Internal contractor using the key", verdict: "ruled_out", support: [], contra: [1] },
    ],
    actions: ["rotate_key", "block_ip"], rule: "Leaked credential used externally",
  },
  malware_indicator: {
    key: "malware_indicator", category: "Malware", severity: "medium",
    title: "Malware indicator on {asset}",
    summary: "A process on {asset} matched a simulated threat indicator and contacted {ip}.",
    uncertainty: "The indicator has medium source quality. The process may be a legitimate tool with a similar signature.",
    steps: [
      { type: "process_indicator_match", count: 1, outcome: "success", severity: "medium", source: "host" },
      { type: "outbound_beacon", count: 6, outcome: "success", severity: "medium", source: "host" },
    ],
    evidence: [
      { kind: "Indicator match", summary: "A running process matched a threat indicator on {asset}.", step: 0 },
      { kind: "Periodic outbound traffic", summary: "Six regular connections to {ip} at fixed intervals.", step: 1 },
    ],
    claims: [
      { text: "A process matched a known indicator.", ev: [0] },
      { text: "Regular outbound connections suggest beaconing.", ev: [1] },
    ],
    hyps: [
      { title: "Commodity malware beaconing", verdict: "plausible", support: [0, 1], contra: [] },
      { title: "Legitimate monitoring agent", verdict: "plausible", support: [], contra: [0] },
    ],
    actions: ["isolate_host"], rule: "Indicator match with outbound beacon",
  },
  api_abuse: {
    key: "api_abuse", category: "Application abuse", severity: "medium",
    title: "Unusual API enumeration against {asset}",
    summary: "Sequential requests from {ip} walked through resource identifiers on {asset}.",
    uncertainty: "Requests were rejected for most identifiers. Impact appears limited.",
    steps: [{ type: "api_enumeration", count: 14, outcome: "partial", severity: "medium", source: "edge" }],
    evidence: [{ kind: "Request pattern", summary: "14 sequential requests from {ip} against {asset}, most returning not found.", step: 0 }],
    claims: [{ text: "Sequential identifier probing indicates automated enumeration.", ev: [0] }],
    hyps: [
      { title: "Automated scraping or reconnaissance", verdict: "leading", support: [0], contra: [] },
      { title: "Misconfigured integration client", verdict: "plausible", support: [], contra: [0] },
    ],
    actions: ["block_ip"], rule: "Sequential identifier enumeration",
  },
  misconfig: {
    key: "misconfig", category: "Exposure", severity: "medium",
    title: "Storage bucket made public on {asset}",
    summary: "An access policy on {asset} allowed public reads.",
    uncertainty: "No access by unknown parties is recorded in the logs available.",
    steps: [{ type: "bucket_policy_changed", count: 1, outcome: "success", severity: "medium", source: "cloud" }],
    evidence: [{ kind: "Policy change", summary: "A policy change on {asset} enabled public read access.", step: 0 }],
    claims: [{ text: "A policy change opened the storage to public reads.", ev: [0] }],
    hyps: [{ title: "Accidental misconfiguration", verdict: "leading", support: [0], contra: [] }],
    actions: ["close_port"], rule: "Public storage policy",
  },
  port_scan: {
    key: "port_scan", category: "Reconnaissance", severity: "low",
    title: "Port scan against {asset}",
    summary: "{ip} probed many ports on {asset}. No service responded unexpectedly.",
    uncertainty: "Routine internet background noise is the most likely cause.",
    steps: [{ type: "port_scan", count: 12, outcome: "blocked", severity: "low", source: "edge" }],
    evidence: [{ kind: "Scan pattern", summary: "12 connection attempts to distinct ports from {ip}, all blocked at the edge.", step: 0 }],
    claims: [{ text: "A single address probed many ports and was blocked.", ev: [0] }],
    hyps: [{ title: "Internet background scanning", verdict: "leading", support: [0], contra: [] }],
    actions: ["block_ip"], rule: "Port scan",
  },
  policy_violation: {
    key: "policy_violation", category: "Policy", severity: "info",
    title: "Policy deviation: shared credential on {asset}",
    summary: "A service account on {asset} was used by two different hosts.",
    uncertainty: "May be an intentional failover pair.",
    steps: [{ type: "shared_credential_use", count: 2, outcome: "success", severity: "info", source: "cloud" }],
    evidence: [{ kind: "Credential reuse", summary: "A service account on {asset} authenticated from two hosts.", step: 0 }],
    claims: [{ text: "One service account was used from two hosts.", ev: [0] }],
    hyps: [{ title: "Intentional failover configuration", verdict: "plausible", support: [], contra: [0] }],
    actions: ["rotate_key"], rule: "Shared credential",
  },
};

export const GENERIC_ORDER = ["credential_stuffing", "api_abuse", "impossible_travel", "port_scan", "data_export", "malware_indicator", "suspicious_payout", "misconfig", "privilege_escalation", "policy_violation", "exposed_service", "leaked_key"];

export interface VulnTemplate { title: string; severity: Severity; description: string; remediation: string[]; exploited: boolean }

export const VULN_TEMPLATES: VulnTemplate[] = [
  { title: "Outdated TLS configuration", severity: "medium", description: "Legacy cipher suites are enabled on a public listener.", remediation: ["Disable legacy cipher suites", "Enforce a modern TLS profile", "Re-scan to confirm"], exploited: false },
  { title: "Unauthenticated diagnostic endpoint", severity: "high", description: "A diagnostics endpoint responds without authentication.", remediation: ["Require authentication", "Restrict to a management network", "Verify with an external probe"], exploited: false },
  { title: "Stale dependency with deserialization weakness", severity: "high", description: "A serialization library is several releases behind.", remediation: ["Upgrade to the maintained release", "Add type allowlisting for inputs", "Run the regression suite"], exploited: true },
  { title: "Over-permissive service role", severity: "high", description: "A workload role holds permissions beyond its needs.", remediation: ["Reduce to least privilege", "Review role usage for 30 days", "Remove unused permissions"], exploited: false },
  { title: "Missing rate limiting on login endpoint", severity: "high", description: "Repeated failures are not throttled per identity.", remediation: ["Add per-identity and per-network limits", "Add progressive delays", "Alert on lockout spikes"], exploited: true },
  { title: "Verbose error responses", severity: "low", description: "Error pages disclose stack traces and internal paths.", remediation: ["Return generic errors", "Log detail server-side only"], exploited: false },
  { title: "Database admin port reachable from app tier", severity: "high", description: "Administrative access is allowed from the whole application subnet.", remediation: ["Limit to a bastion segment", "Rotate administrative credentials"], exploited: false },
  { title: "Unrotated long-lived access key", severity: "critical", description: "An access key has not been rotated in over a year.", remediation: ["Rotate the key", "Move to short-lived credentials", "Alert on key age"], exploited: true },
  { title: "Public object storage listing", severity: "critical", description: "A bucket permits anonymous listing.", remediation: ["Block public access", "Audit object ACLs", "Enable access logging"], exploited: false },
  { title: "Insufficient log retention", severity: "low", description: "Log retention is below policy.", remediation: ["Extend retention", "Archive to cold storage"], exploited: false },
  { title: "Weak session lifetime", severity: "medium", description: "Sessions persist for 30 days without re-authentication.", remediation: ["Shorten idle lifetime", "Add step-up for sensitive actions"], exploited: false },
  { title: "Container image runs as root", severity: "medium", description: "A production image uses the root user.", remediation: ["Add a non-root user", "Drop unneeded capabilities"], exploited: false },
  { title: "Unsigned webhook callbacks accepted", severity: "medium", description: "Inbound callbacks are processed without signature checks.", remediation: ["Require signatures", "Reject unsigned callbacks"], exploited: false },
  { title: "Default credentials on management interface", severity: "critical", description: "A management console accepts vendor default credentials.", remediation: ["Change credentials", "Restrict network access", "Enable MFA"], exploited: false },
  { title: "Backup encryption key shared across environments", severity: "medium", description: "One key protects backups in several environments.", remediation: ["Issue per-environment keys"], exploited: false },
  { title: "Cross-site scripting in internal admin panel", severity: "high", description: "User-supplied input is reflected without encoding.", remediation: ["Encode output", "Add a content security policy"], exploited: false },
  { title: "Missing MFA for privileged accounts", severity: "high", description: "Some administrators can sign in without a second factor.", remediation: ["Enforce MFA for all administrators"], exploited: false },
  { title: "Open redirect on login flow", severity: "low", description: "The return URL parameter is not validated.", remediation: ["Allowlist return destinations"], exploited: false },
  { title: "Outdated operating system packages", severity: "medium", description: "Several hosts lack recent security updates.", remediation: ["Apply updates in a maintenance window", "Enable automatic security patches"], exploited: false },
  { title: "Excessive API token scope", severity: "medium", description: "Integration tokens carry write scopes they never use.", remediation: ["Reissue with read-only scopes"], exploited: false },
];
