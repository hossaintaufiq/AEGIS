import type { Deployment, IntegrationKind, PlanId, TenantStatus } from "@/domain/schemas";

export interface Profile {
  id: string;
  slug: string;
  name: string;
  industry: string;
  domain: string;
  prefix: string;
  plan: PlanId;
  deployment: Deployment;
  region: string;
  status: TenantStatus;
  mrr: number;
  rich: boolean;
  txn: string;
  assetNames: string[];
  integrations: IntegrationKind[];
  scripted: string[];
  counts: { assets: number; users: number; incidents: number; vulns: number; events: number };
  strictApprovals: boolean;
  createdDaysAgo: number;
  renewalDays: number;
  onboardingDone: Record<string, boolean>;
}

const allDone = { profile: true, authorization: true, source: true, assets: true, policy: true, team: true, detection: true };

export const PROFILES: Profile[] = [
  {
    id: "ten_nodibazar", slug: "nodibazar", name: "Nodibazar", industry: "E-commerce", domain: "nodibazar.example", prefix: "NB",
    plan: "growth", deployment: "shared_cloud", region: "eu-west", status: "active", mrr: 2400, rich: true, txn: "refund", strictApprovals: false,
    assetNames: ["web-storefront", "checkout-service", "api-gateway", "payments-db", "search-cluster", "cdn-edge", "admin-panel", "cart-service", "inventory-db", "redis-cache", "email-service", "order-worker", "recommendation-api", "auth-service", "image-resizer", "analytics-pipeline", "seller-portal", "mobile-api"],
    integrations: ["aws", "cloudflare", "auth0", "log_shipper", "sdk", "webhook", "github"],
    scripted: ["credential_stuffing", "suspicious_payout", "impossible_travel", "port_scan"],
    counts: { assets: 44, users: 9, incidents: 28, vulns: 64, events: 430 }, createdDaysAgo: 210, renewalDays: 48, onboardingDone: allDone,
  },
  {
    id: "ten_harbourline", slug: "harbourline-bank", name: "Harbourline Bank", industry: "Banking", domain: "harbourline.example", prefix: "HB",
    plan: "enterprise", deployment: "self_hosted", region: "uk-south", status: "active", mrr: 9800, rich: true, txn: "transfer", strictApprovals: true,
    assetNames: ["core-banking-db", "internet-banking-web", "mobile-banking-api", "swift-gateway", "hsm-cluster", "domain-controller", "card-switch", "kyc-service", "payments-orchestrator", "siem-forwarder", "atm-network-gateway", "fraud-engine", "customer-data-warehouse", "treasury-app", "branch-vpn"],
    integrations: ["azure", "entra", "splunk", "log_shipper", "cloudflare", "sdk", "webhook"],
    scripted: ["privilege_escalation", "data_export", "credential_stuffing", "suspicious_payout"],
    counts: { assets: 46, users: 10, incidents: 30, vulns: 68, events: 460 }, createdDaysAgo: 340, renewalDays: 120, onboardingDone: allDone,
  },
  {
    id: "ten_tessaly", slug: "tessaly-cloud", name: "Tessaly Cloud", industry: "SaaS", domain: "tessaly.example", prefix: "TC",
    plan: "growth", deployment: "private_cloud", region: "us-east", status: "active", mrr: 3100, rich: true, txn: "billing credit", strictApprovals: false,
    assetNames: ["control-plane-api", "tenant-db-shard", "k8s-prod-cluster", "build-runner", "artifact-registry", "assets-bucket", "auth-gateway", "billing-service", "status-page", "queue-broker", "metrics-store", "docs-site", "webhook-dispatcher", "admin-console", "ml-inference-service"],
    integrations: ["gcp", "okta", "github", "aws", "log_shipper", "sdk", "webhook"],
    scripted: ["exposed_service", "leaked_key", "api_abuse", "misconfig"],
    counts: { assets: 42, users: 9, incidents: 26, vulns: 62, events: 410 }, createdDaysAgo: 150, renewalDays: 75, onboardingDone: allDone,
  },
  {
    id: "ten_quillfeather", slug: "quillfeather-media", name: "Quillfeather Media", industry: "Media", domain: "quillfeather.example", prefix: "QM",
    plan: "trial", deployment: "shared_cloud", region: "eu-west", status: "trial", mrr: 0, rich: false, txn: "refund", strictApprovals: false,
    assetNames: ["cms-web", "media-cdn", "subscriber-db", "newsletter-service", "ad-server"], integrations: ["aws", "log_shipper"],
    scripted: ["credential_stuffing", "port_scan"], counts: { assets: 9, users: 4, incidents: 5, vulns: 9, events: 90 }, createdDaysAgo: 9, renewalDays: 5,
    onboardingDone: { ...allDone, policy: false, team: false, detection: true },
  },
  {
    id: "ten_brightfen", slug: "brightfen-logistics", name: "Brightfen Logistics", industry: "Logistics", domain: "brightfen.example", prefix: "BL",
    plan: "growth", deployment: "shared_cloud", region: "eu-central", status: "onboarding", mrr: 0, rich: false, txn: "refund", strictApprovals: false,
    assetNames: ["fleet-tracker-api", "warehouse-app"], integrations: [], scripted: [], counts: { assets: 0, users: 2, incidents: 0, vulns: 0, events: 0 },
    createdDaysAgo: 2, renewalDays: 28, onboardingDone: { profile: true, authorization: true, source: false, assets: false, policy: false, team: false, detection: false },
  },
  {
    id: "ten_corvane", slug: "corvane-health", name: "Corvane Health", industry: "Healthcare", domain: "corvane.example", prefix: "CH",
    plan: "growth", deployment: "private_cloud", region: "us-west", status: "degraded", mrr: 2400, rich: false, txn: "refund", strictApprovals: true,
    assetNames: ["patient-portal", "ehr-gateway", "imaging-archive", "appointments-api", "lab-results-db"], integrations: ["azure", "entra", "log_shipper"],
    scripted: ["data_export", "misconfig"], counts: { assets: 12, users: 4, incidents: 6, vulns: 11, events: 120 }, createdDaysAgo: 95, renewalDays: 60, onboardingDone: allDone,
  },
  {
    id: "ten_pelham", slug: "pelham-moss-retail", name: "Pelham & Moss Retail", industry: "Retail", domain: "pelhammoss.example", prefix: "PM",
    plan: "growth", deployment: "shared_cloud", region: "eu-west", status: "overdue", mrr: 2400, rich: false, txn: "refund", strictApprovals: false,
    assetNames: ["pos-gateway", "loyalty-api", "store-web", "stock-db", "returns-service"], integrations: ["aws", "cloudflare", "sdk"],
    scripted: ["suspicious_payout", "api_abuse"], counts: { assets: 11, users: 4, incidents: 5, vulns: 10, events: 100 }, createdDaysAgo: 180, renewalDays: -12, onboardingDone: allDone,
  },
  {
    id: "ten_dunmere", slug: "dunmere-insurance", name: "Dunmere Insurance", industry: "Insurance", domain: "dunmere.example", prefix: "DI",
    plan: "enterprise", deployment: "private_cloud", region: "uk-south", status: "suspended", mrr: 0, rich: false, txn: "payout", strictApprovals: true,
    assetNames: ["claims-portal", "policy-db", "broker-api", "document-store", "underwriting-app"], integrations: ["azure", "entra", "splunk"],
    scripted: ["privilege_escalation", "credential_stuffing"], counts: { assets: 10, users: 3, incidents: 4, vulns: 8, events: 70 }, createdDaysAgo: 260, renewalDays: -30, onboardingDone: allDone,
  },
];

export const FIRST = ["Amara", "Bastien", "Chiara", "Dmitri", "Elif", "Farid", "Greta", "Hugo", "Ines", "Jonas", "Kavya", "Lars", "Mei", "Noor", "Oskar", "Priya", "Quentin", "Rosa", "Soren", "Tamsin", "Umar", "Vera", "Wilhelm", "Xiomara", "Yusuf", "Zofia", "Anders", "Beatriz", "Callum", "Dalia"];
export const LAST = ["Aldric", "Bellweather", "Castellan", "Dorrance", "Everhart", "Falkner", "Garrow", "Hollis", "Ivanek", "Jessop", "Kestrel", "Lindqvist", "Marlowe", "Nakagawa", "Okafor", "Pemberton", "Quarrie", "Rasmussen", "Sorrel", "Thackeray", "Underhill", "Vasquez", "Whitlock", "Yarrow", "Zelenko"];

export const BG_EVENT_TYPES: Record<string, { type: string; source: "idp" | "cloud" | "app" | "edge" | "host"; weight: number }[]> = {
  default: [
    { type: "login_success", source: "idp", weight: 30 },
    { type: "login_failed", source: "idp", weight: 8 },
    { type: "api_request", source: "app", weight: 25 },
    { type: "file_download", source: "app", weight: 8 },
    { type: "config_change", source: "cloud", weight: 5 },
    { type: "session_refresh", source: "idp", weight: 14 },
    { type: "waf_block", source: "edge", weight: 6 },
    { type: "process_start", source: "host", weight: 4 },
  ],
};
