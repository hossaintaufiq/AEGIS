/** Original illustration: attacks travel inward and are stopped at the shield wall around the protected assets. */
import { Cloud, Database, Laptop, Server } from "lucide-react";

const C = 300;
const WALL = 176;

/** Rounded so server and client render identical markup. */
const at = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: Math.round((C + r * Math.cos(a)) * 10) / 10, y: Math.round((C + r * Math.sin(a)) * 10) / 10 };
};

const ATTACKS = [
  { deg: 198, delay: "0s" },
  { deg: 322, delay: "1.3s" },
  { deg: 62, delay: "2.6s" },
  { deg: 128, delay: "3.7s" },
];

const ASSETS = [
  { deg: 225, Icon: Server },
  { deg: 315, Icon: Cloud },
  { deg: 45, Icon: Database },
  { deg: 135, Icon: Laptop },
];

export function PerimeterArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 600" className={className} aria-hidden focusable="false">
      <defs>
        <radialGradient id="pa-glow">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.32" />
          <stop offset="60%" stopColor="var(--accent)" stopOpacity="0.07" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pa-shield" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" />
          <stop offset="100%" stopColor="var(--info)" />
        </linearGradient>
        <linearGradient id="pa-sweep" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.22" />
        </linearGradient>
      </defs>

      <circle cx={C} cy={C} r="280" fill="url(#pa-glow)" />

      {[88, 132, 228, 272].map((r) => (
        <circle key={r} cx={C} cy={C} r={r} fill="none" stroke="var(--line-strong)" strokeOpacity={r > WALL ? 0.45 : 0.8} strokeDasharray={r > WALL ? "2 8" : undefined} />
      ))}

      <g className="pa-sweep">
        <path d={`M${C} ${C} L${at(-55, WALL).x} ${at(-55, WALL).y} A${WALL} ${WALL} 0 0 1 ${at(0, WALL).x} ${at(0, WALL).y} Z`} fill="url(#pa-sweep)" />
      </g>

      {/* The wall: a segmented ring with a finer inner trace. */}
      <circle cx={C} cy={C} r={WALL} fill="none" stroke="var(--accent)" strokeOpacity="0.75" strokeWidth="6" strokeDasharray="66 8" />
      <circle cx={C} cy={C} r={WALL - 11} fill="none" stroke="var(--accent)" strokeOpacity="0.25" />

      {ASSETS.map(({ deg, Icon }) => {
        const p = at(deg, 112);
        return (
          <g key={deg}>
            <line x1={C} y1={C} x2={p.x} y2={p.y} stroke="var(--accent)" strokeOpacity="0.3" />
            <circle cx={p.x} cy={p.y} r="23" fill="var(--raised)" stroke="var(--line-strong)" />
            <Icon x={p.x - 11} y={p.y - 11} width={22} height={22} color="var(--fg)" strokeWidth={1.6} />
          </g>
        );
      })}

      {ATTACKS.map(({ deg, delay }) => {
        const from = at(deg, 292);
        const hit = at(deg, WALL + 4);
        return (
          <g key={deg}>
            <line x1={from.x} y1={from.y} x2={hit.x} y2={hit.y} stroke="var(--crit)" strokeOpacity="0.28" strokeDasharray="3 6" />
            <circle className="pa-threat" cx={hit.x} cy={hit.y} r="5" fill="var(--crit)" style={{ animationDelay: delay, "--dx": `${from.x - hit.x}px`, "--dy": `${from.y - hit.y}px` } as React.CSSProperties} />
            <circle className="pa-impact" cx={hit.x} cy={hit.y} r="13" fill="none" stroke="var(--crit)" strokeWidth="1.5" style={{ animationDelay: delay }} />
          </g>
        );
      })}

      {/* The shield at the centre. */}
      <path d="M300 236 L352 256 V300 C352 334 330 357 300 370 C270 357 248 334 248 300 V256 Z" fill="var(--bg)" stroke="url(#pa-shield)" strokeWidth="4" strokeLinejoin="round" />
      <path d="M278 301 L294 317 L324 284" fill="none" stroke="url(#pa-shield)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
