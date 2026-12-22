import {
  Activity,
  Bug,
  LayoutDashboard,
  Network,
  Plug,
  Radar,
  ServerCog,
  Settings,
  Siren,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/threat-intelligence", label: "Threat Intelligence", icon: Radar },
  { href: "/agents", label: "AI Agent Network", icon: Network },
  { href: "/incidents", label: "Incidents", icon: Siren },
  { href: "/vulnerabilities", label: "Vulnerability Center", icon: Bug },
  { href: "/infrastructure", label: "Infrastructure", icon: ServerCog },
  { href: "/integrations", label: "Integrations", icon: Plug },
  { href: "/audit", label: "Activity & Audit Logs", icon: Activity },
  { href: "/settings", label: "Settings", icon: Settings },
];

export const SIMULATION_HREF = "/simulation";

export function labelForPath(pathname: string): string {
  if (pathname === SIMULATION_HREF) return "Security Simulation";
  return NAV_ITEMS.find((n) => (n.href === "/" ? pathname === "/" : pathname.startsWith(n.href)))?.label ?? "Overview";
}
