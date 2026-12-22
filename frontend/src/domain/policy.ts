import type { ActionKind, Criticality, Policy, PolicyMode, PolicyRule } from "./schemas";

export interface PolicyDecision {
  mode: PolicyMode;
  requiredApprovals: number;
  allowed: boolean;
  rule: string;
  explanation: string;
}

const MODE_TEXT: Record<PolicyMode, string> = {
  auto: "Runs automatically",
  one_approver: "Needs one approver",
  two_approvers: "Needs two approvers",
  forbidden: "Forbidden by policy",
};
export const POLICY_MODE_LABEL = MODE_TEXT;

/**
 * Deterministic policy engine. The AI proposes; this function decides what is allowed.
 * No randomness, no model calls, no side effects.
 */
export function evaluatePolicy(policy: Policy, action: ActionKind, criticality: Criticality, killSwitch = false): PolicyDecision {
  if (killSwitch) {
    return { mode: "forbidden", requiredApprovals: 0, allowed: false, rule: "kill switch", explanation: "The kill switch is active. All agent actions are stopped." };
  }
  const rule: PolicyRule | undefined = policy.rules.find((r) => r.action === action && r.criticality === criticality);
  const mode: PolicyMode = rule?.mode ?? "two_approvers";
  const requiredApprovals = mode === "two_approvers" ? 2 : mode === "one_approver" ? 1 : 0;
  return {
    mode,
    requiredApprovals,
    allowed: mode !== "forbidden",
    rule: `${action} on ${criticality} assets`,
    explanation: rule ? `${MODE_TEXT[mode]} for ${action.replace(/_/g, " ")} on ${criticality}-criticality assets.` : "No explicit rule, defaulting to two approvers.",
  };
}

export const ACTION_LABEL: Record<ActionKind, string> = {
  revoke_session: "Revoke session",
  block_ip: "Block IP address",
  disable_account: "Disable account",
  force_password_reset: "Force password reset",
  isolate_host: "Isolate host",
  rotate_key: "Rotate access key",
  close_port: "Close exposed port",
  quarantine_asset: "Quarantine asset",
};
