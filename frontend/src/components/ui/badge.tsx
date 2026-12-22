import { cn } from "@/lib/utils";
import type { ActionStatus, IncidentStatus, Severity } from "@/domain/schemas";

type Tone = "neutral" | "accent" | "ok" | "warn" | "crit" | "high" | "info";
const TONES: Record<Tone, string> = {
  neutral: "bg-raised text-muted border-line",
  accent: "bg-accent-soft text-accent border-transparent",
  ok: "bg-ok-soft text-ok border-transparent",
  warn: "bg-warn-soft text-warn border-transparent",
  crit: "bg-crit-soft text-crit border-transparent",
  high: "bg-high-soft text-high border-transparent",
  info: "bg-info-soft text-info border-transparent",
};

export function Badge({ tone = "neutral", className, children, dot }: { tone?: Tone; className?: string; children: React.ReactNode; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium leading-5 whitespace-nowrap", TONES[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

const SEV_TONE: Record<Severity, Tone> = { critical: "crit", high: "high", medium: "warn", low: "accent", info: "neutral" };
/** Text label always accompanies the colour, so severity never relies on colour alone. */
export const SeverityBadge = ({ severity }: { severity: Severity }) => <Badge tone={SEV_TONE[severity]} dot>{severity[0].toUpperCase() + severity.slice(1)}</Badge>;

export const STATUS_LABEL: Record<IncidentStatus, string> = {
  new: "New", triaging: "Triaging", investigating: "Investigating", awaiting_approval: "Awaiting approval", contained: "Contained", resolved: "Resolved", false_positive: "False positive",
};
const STATUS_TONE: Record<IncidentStatus, Tone> = { new: "accent", triaging: "info", investigating: "info", awaiting_approval: "warn", contained: "ok", resolved: "ok", false_positive: "neutral" };
export const StatusBadge = ({ status }: { status: IncidentStatus }) => <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;

export const ACTION_STATUS_LABEL: Record<ActionStatus, string> = {
  proposed: "Proposed", pending_approval: "Pending approval", approved: "Approved", executed: "Executed", rejected: "Rejected", failed_rolled_back: "Failed, rolled back", blocked_by_policy: "Blocked by policy",
};
const ACTION_TONE: Record<ActionStatus, Tone> = { proposed: "neutral", pending_approval: "warn", approved: "ok", executed: "ok", rejected: "crit", failed_rolled_back: "high", blocked_by_policy: "crit" };
export const ActionStatusBadge = ({ status }: { status: ActionStatus }) => <Badge tone={ACTION_TONE[status]}>{ACTION_STATUS_LABEL[status]}</Badge>;
