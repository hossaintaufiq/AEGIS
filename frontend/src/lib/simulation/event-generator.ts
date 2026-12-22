import type { AgentId, EventStatus, SecurityEvent, Severity, ThreatCategory } from "@/types";
import { ASSET_IDS, SIM_EPOCH } from "@/lib/data/demo-data";
import { minutesBefore } from "@/lib/utils/format";

/** Small deterministic PRNG so the same index always yields the same event. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Template {
  summaries: string[];
  sources: AgentId[];
  severities: Severity[];
  assets: string[];
}

const TEMPLATES: Record<ThreatCategory, Template> = {
  "Unauthorized Access": {
    summaries: ["Access attempt to restricted admin route", "Login from previously unseen network to privileged account", "Direct access attempt bypassing gateway"],
    sources: ["sentinel", "sentinel", "pathfinder"],
    severities: ["high", "medium", "medium", "low"],
    assets: ["production-api-01", "auth-service-02", "database-primary-01"],
  },
  "Credential Abuse": {
    summaries: ["Repeated failed logins across many identities", "Impossible-travel session pair detected", "Service credential used outside normal schedule"],
    sources: ["sentinel", "sentinel", "investigator"],
    severities: ["high", "high", "medium", "low"],
    assets: ["auth-service-02", "production-api-01", "payment-gateway-01"],
  },
  "Malware Indicators": {
    summaries: ["File hash matches simulated indicator set", "Unsigned binary executed from temp directory", "Outbound beacon-like periodic connection"],
    sources: ["sentinel", "oracle", "sentinel"],
    severities: ["critical", "high", "medium", "low", "info"],
    assets: ["worker-cluster-01", "monitoring-node-01", "production-api-01"],
  },
  "Network Anomaly": {
    summaries: ["Traffic volume 2.8x above hourly baseline", "Unexpected lateral connection between tiers", "DNS query pattern deviates from baseline"],
    sources: ["sentinel", "pathfinder", "sentinel"],
    severities: ["medium", "medium", "low", "low", "info"],
    assets: ["worker-cluster-01", "database-primary-01", "payment-gateway-01", "monitoring-node-01"],
  },
  "Privilege Escalation": {
    summaries: ["Administrative group membership changed", "Unexpected privileged role assumption", "Sudo policy modified outside change window"],
    sources: ["sentinel", "investigator", "sentinel"],
    severities: ["critical", "high", "high", "medium"],
    assets: ["production-api-01", "auth-service-02", "worker-cluster-01"],
  },
  "Suspicious API Activity": {
    summaries: ["Sequential enumeration of resource identifiers", "Bulk export request outside normal pattern", "High error rate on authenticated endpoint"],
    sources: ["sentinel", "sentinel", "vulncore"],
    severities: ["high", "medium", "medium", "low", "info"],
    assets: ["production-api-01", "payment-gateway-01", "worker-cluster-01"],
  },
  "Configuration Exposure": {
    summaries: ["Diagnostic listener reachable without authentication", "Permissive network rule on administrative port", "Secret detected in job configuration"],
    sources: ["pathfinder", "vulncore", "pathfinder"],
    severities: ["high", "medium", "medium", "low"],
    assets: ["worker-cluster-01", "database-primary-01", "payment-gateway-01", "monitoring-node-01"],
  },
};

const CATEGORY_LIST = Object.keys(TEMPLATES) as ThreatCategory[];
/** Weighted so Credential Abuse and Network Anomaly are most common, like real telemetry. */
const CATEGORY_WEIGHTS = [10, 16, 6, 18, 8, 14, 12];

function pick<T>(rng: () => number, items: T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function pickCategory(rng: () => number): ThreatCategory {
  const total = CATEGORY_WEIGHTS.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < CATEGORY_LIST.length; i++) {
    r -= CATEGORY_WEIGHTS[i];
    if (r <= 0) return CATEGORY_LIST[i];
  }
  return CATEGORY_LIST[0];
}

export function statusForAge(severity: Severity, ageSeconds: number): EventStatus {
  if (ageSeconds < 10) return "new";
  if (severity === "info" || severity === "low") return ageSeconds > 40 ? "resolved" : "triaged";
  if (ageSeconds < 25) return "triaged";
  if (ageSeconds < 90) return "investigating";
  return severity === "critical" ? "contained" : "resolved";
}

/** Deterministic event for sequence number `n`. */
export function generateEvent(n: number, timestamp: string): SecurityEvent {
  const rng = mulberry32(n * 7919 + 13);
  const category = pickCategory(rng);
  const t = TEMPLATES[category];
  return {
    id: `EVT-${10000 + n}`,
    timestamp,
    category,
    assetId: pick(rng, t.assets.filter((a) => ASSET_IDS.includes(a))),
    severity: pick(rng, t.severities),
    source: pick(rng, t.sources),
    status: "new",
    summary: pick(rng, t.summaries),
  };
}

export const SEED_EVENT_COUNT = 56;

/** Initial history: events spread across the last ~6 hours ending at the simulation epoch. */
export function seedEvents(): SecurityEvent[] {
  const events: SecurityEvent[] = [];
  for (let i = 0; i < SEED_EVENT_COUNT; i++) {
    const minutesAgo = Math.round((SEED_EVENT_COUNT - i) * 12.4);
    const e = generateEvent(i, minutesBefore(SIM_EPOCH, minutesAgo));
    const severe = e.severity === "critical" || e.severity === "high";
    if (minutesAgo < 20) e.status = severe ? "investigating" : "triaged";
    else if (minutesAgo < 60) e.status = severe ? (e.severity === "critical" ? "contained" : "investigating") : "resolved";
    else e.status = e.severity === "critical" ? "contained" : "resolved";
    events.push(e);
  }
  return events.reverse();
}
