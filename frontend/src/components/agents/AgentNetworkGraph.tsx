"use client";

import { useMemo, useState } from "react";
import type { Agent, AgentId } from "@/types";
import { AGENT_STATUS_META } from "@/lib/utils/meta";
import { AGENT_ICONS, WORKFLOW_EDGES } from "./agent-icons";
import { cn } from "@/lib/utils/format";

const W = 900;
const H = 500;
const CX = W / 2;
const CY = H / 2;

function layout(agents: Agent[]) {
  const pos = new Map<AgentId, { x: number; y: number }>();
  pos.set("command", { x: CX, y: CY });
  const specialists = agents.filter((a) => a.id !== "command");
  specialists.forEach((a, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / specialists.length;
    pos.set(a.id, { x: CX + Math.cos(angle) * 330, y: CY + Math.sin(angle) * 185 });
  });
  return pos;
}

const ACTIVE = new Set(["analyzing", "investigating", "responding"]);

export function AgentNetworkGraph({ agents, onSelect }: { agents: Agent[]; onSelect: (id: AgentId) => void }) {
  const [hover, setHover] = useState<AgentId | null>(null);
  const pos = useMemo(() => layout(agents), [agents]);
  const byId = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);

  const connected = (a: AgentId, b: AgentId) => hover === null || hover === a || hover === b;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="group" aria-label="AI agent network. Select an agent node to open its details.">
      <defs>
        <radialGradient id="hub-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#39B8FF" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#39B8FF" stopOpacity="0" />
        </radialGradient>
        <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
          <path d="M30 0H0V30" fill="none" stroke="#1D2B3D" strokeWidth="0.5" opacity="0.5" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="url(#grid)" />
      <circle cx={CX} cy={CY} r={170} fill="url(#hub-glow)" />
      <ellipse cx={CX} cy={CY} rx={330} ry={185} fill="none" stroke="#1D2B3D" strokeDasharray="2 6" />

      {/* Workflow edges between specialists */}
      {WORKFLOW_EDGES.map(([a, b]) => {
        const pa = pos.get(a)!;
        const pb = pos.get(b)!;
        const dim = !connected(a, b);
        return (
          <path
            key={`${a}-${b}`}
            d={`M${pa.x} ${pa.y} Q${CX + (pa.x + pb.x - 2 * CX) * 0.35} ${CY + (pa.y + pb.y - 2 * CY) * 0.35} ${pb.x} ${pb.y}`}
            fill="none"
            stroke="#7C6CFF"
            strokeWidth={1}
            strokeOpacity={dim ? 0.08 : 0.4}
            strokeDasharray="3 5"
          />
        );
      })}

      {/* Hub-and-spoke from Command */}
      {agents
        .filter((a) => a.id !== "command")
        .map((a) => {
          const p = pos.get(a.id)!;
          const active = ACTIVE.has(a.status);
          const dim = !connected("command", a.id);
          const color = AGENT_STATUS_META[a.status].hex;
          return (
            <g key={a.id} opacity={dim ? 0.2 : 1}>
              <line x1={CX} y1={CY} x2={p.x} y2={p.y} stroke="#1D2B3D" strokeWidth={1.5} />
              <line x1={CX} y1={CY} x2={p.x} y2={p.y} stroke={color} strokeWidth={1.5} strokeOpacity={active ? 0.9 : 0.35} className={active ? "flow-line" : undefined} />
            </g>
          );
        })}

      {/* Nodes */}
      {agents.map((a) => {
        const p = pos.get(a.id)!;
        const hub = a.id === "command";
        const r = hub ? 42 : 30;
        const color = AGENT_STATUS_META[a.status].hex;
        const Icon = AGENT_ICONS[a.id];
        const active = ACTIVE.has(a.status);
        const dim = hover !== null && hover !== a.id && !(hover === "command" || a.id === "command") && !WORKFLOW_EDGES.some(([x, y]) => (x === hover && y === a.id) || (y === hover && x === a.id));
        return (
          <g
            key={a.id}
            role="button"
            tabIndex={0}
            aria-label={`${a.name}, ${a.role}, ${AGENT_STATUS_META[a.status].label}`}
            onClick={() => onSelect(a.id)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect(a.id))}
            onMouseEnter={() => setHover(a.id)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(a.id)}
            onBlur={() => setHover(null)}
            className={cn("cursor-pointer outline-none transition-opacity focus-visible:[&>circle:first-of-type]:stroke-white")}
            opacity={dim ? 0.3 : 1}
          >
            {active && <circle cx={p.x} cy={p.y} r={r} fill="none" stroke={color} strokeWidth={1.5} className="pulse-ring" />}
            <circle cx={p.x} cy={p.y} r={r + 6} fill="transparent" />
            <circle cx={p.x} cy={p.y} r={r} fill="#0D1421" stroke={color} strokeWidth={hub ? 2 : 1.5} />
            <circle cx={p.x} cy={p.y} r={r - 5} fill="#111B2B" />
            <Icon x={p.x - (hub ? 12 : 10)} y={p.y - (hub ? 12 : 10)} width={hub ? 24 : 20} height={hub ? 24 : 20} color={color} strokeWidth={1.6} />
            <text x={p.x} y={p.y + r + 16} textAnchor="middle" fill="#EDF4FC" fontSize="12.5" fontWeight="600">
              {a.name}
            </text>
            <text x={p.x} y={p.y + r + 30} textAnchor="middle" fill="#5D6F86" fontSize="10.5">
              {a.role}
            </text>
            <circle cx={p.x + r * 0.72} cy={p.y - r * 0.72} r={4.5} fill={color} stroke="#080C14" strokeWidth={2} />
          </g>
        );
      })}
      <desc>{`Hub-and-spoke network: AEGIS Command coordinates ${byId.size - 1} specialist agents.`}</desc>
    </svg>
  );
}
