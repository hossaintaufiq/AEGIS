import { Brain, Bug, Compass, Eye, RotateCcw, Radar, Search, Shield, type LucideIcon } from "lucide-react";
import type { AgentId } from "@/types";

export const AGENT_ICONS: Record<AgentId, LucideIcon> = {
  command: Brain,
  sentinel: Eye,
  pathfinder: Compass,
  vulncore: Bug,
  investigator: Search,
  guardian: Shield,
  recovery: RotateCcw,
  oracle: Radar,
};

/** Coordination edges between specialists, in addition to the hub-and-spoke links to Command. */
export const WORKFLOW_EDGES: [AgentId, AgentId][] = [
  ["sentinel", "investigator"],
  ["pathfinder", "vulncore"],
  ["investigator", "guardian"],
  ["guardian", "recovery"],
  ["oracle", "investigator"],
  ["vulncore", "recovery"],
];
