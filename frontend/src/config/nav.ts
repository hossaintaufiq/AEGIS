import { Activity, BarChart3, Bell, BookOpen, Bot, Building2, CreditCard, FileText, FlaskConical, Gauge, HeartPulse, LayoutDashboard, LayoutTemplate, Lock, Network, Plug, ScrollText, Search, Settings, ShieldAlert, ShieldCheck, SlidersHorizontal, Sparkles, Users, Bug, Radar, CheckSquare, type LucideIcon } from "lucide-react";
import type { Permission } from "@/domain/permissions";

export interface NavItem { href: string; label: string; icon: LucideIcon; perm: Permission; badge?: "approvals" | "incidents" }
export interface NavGroup { label: string; items: NavItem[] }

/** `{t}` is replaced with the tenant slug. Visibility comes from the permission matrix, not role names. */
export const CLIENT_NAV: NavGroup[] = [
  { label: "Operate", items: [
    { href: "/t/{t}", label: "Overview", icon: LayoutDashboard, perm: "incident.read" },
    { href: "/t/{t}/incidents", label: "Incidents", icon: ShieldAlert, perm: "incident.read", badge: "incidents" },
    { href: "/t/{t}/approvals", label: "Approvals", icon: CheckSquare, perm: "incident.read", badge: "approvals" },
    { href: "/t/{t}/ask", label: "Ask AEGIS", icon: Sparkles, perm: "ask.use" },
  ] },
  { label: "Investigate", items: [
    { href: "/t/{t}/events", label: "Events", icon: Activity, perm: "incident.read" },
    { href: "/t/{t}/threat-intel", label: "Threat intel", icon: Radar, perm: "incident.read" },
    { href: "/t/{t}/vulnerabilities", label: "Vulnerabilities", icon: Bug, perm: "incident.read" },
    { href: "/t/{t}/assets", label: "Assets", icon: Network, perm: "incident.read" },
  ] },
  { label: "AEGIS", items: [
    { href: "/t/{t}/agents", label: "AI agents", icon: Bot, perm: "incident.read" },
    { href: "/t/{t}/simulation", label: "Simulation lab", icon: FlaskConical, perm: "simulation.run" },
  ] },
  { label: "Govern", items: [
    { href: "/t/{t}/integrations", label: "Integrations", icon: Plug, perm: "integration.read" },
    { href: "/t/{t}/policies", label: "Policies", icon: SlidersHorizontal, perm: "policy.read" },
    { href: "/t/{t}/reports", label: "Reports", icon: FileText, perm: "report.read" },
    { href: "/t/{t}/audit", label: "Audit log", icon: ScrollText, perm: "audit.read" },
    { href: "/t/{t}/team", label: "Team", icon: Users, perm: "team.read" },
    { href: "/t/{t}/settings", label: "Settings", icon: Settings, perm: "settings.read" },
  ] },
];

export const ADMIN_NAV: NavGroup[] = [
  { label: "Platform", items: [
    { href: "/admin", label: "Overview", icon: Gauge, perm: "admin.overview" },
    { href: "/admin/clients", label: "Clients", icon: Building2, perm: "admin.clients.read" },
    { href: "/admin/agents", label: "Agent operations", icon: Bot, perm: "admin.agents" },
    { href: "/admin/usage", label: "Usage", icon: BarChart3, perm: "admin.overview" },
    { href: "/admin/billing", label: "Billing", icon: CreditCard, perm: "admin.billing" },
    { href: "/admin/health", label: "Health", icon: HeartPulse, perm: "admin.overview" },
  ] },
  { label: "Control", items: [
    { href: "/admin/templates", label: "Templates", icon: LayoutTemplate, perm: "admin.platform.manage" },
    { href: "/admin/isolation", label: "Tenant isolation", icon: Lock, perm: "admin.overview" },
    { href: "/admin/audit", label: "Platform audit", icon: ScrollText, perm: "admin.overview" },
    { href: "/admin/team", label: "Platform team", icon: Users, perm: "admin.platform.manage" },
    { href: "/admin/settings", label: "Settings", icon: Settings, perm: "admin.platform.manage" },
  ] },
];

export const ICONS = { Bell, BookOpen, Search, ShieldCheck };
