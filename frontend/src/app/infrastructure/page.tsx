"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Database, KeyRound, Server, ShieldCheck, Wallet, Cpu, Activity, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Meter, Panel, SeverityBadge, KeyValue, SimTag, VulnStatusBadge } from "@/components/shared/ui";
import { Drawer, DrawerSection } from "@/components/shared/Drawer";
import { useAegisStore } from "@/stores/aegis-store";
import { HEALTH_META, SEVERITY_META } from "@/lib/utils/meta";
import { assetOpenVulns } from "@/lib/utils/metrics";
import { cn, relative } from "@/lib/utils/format";
import type { InfrastructureAsset } from "@/types";

const ICONS: Record<string, LucideIcon> = {
  "production-api-01": Server,
  "auth-service-02": KeyRound,
  "database-primary-01": Database,
  "payment-gateway-01": Wallet,
  "worker-cluster-01": Cpu,
  "monitoring-node-01": Activity,
};

function postureColor(p: number) {
  return p >= 85 ? "#21C98B" : p >= 70 ? "#F5B942" : "#FF5364";
}

function DependencyMap({ assets, onSelect, selected }: { assets: InfrastructureAsset[]; onSelect: (id: string) => void; selected: string | null }) {
  const byId = new Map(assets.map((a) => [a.id, a]));
  const hot = (id: string) => selected === id;
  return (
    <svg viewBox="0 0 760 420" className="h-auto w-full" role="group" aria-label="Infrastructure dependency map">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z" fill="#39B8FF" fillOpacity="0.7" />
        </marker>
        <pattern id="grid2" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" fill="none" stroke="#1D2B3D" strokeWidth="0.5" opacity="0.5" /></pattern>
      </defs>
      <rect width="760" height="420" fill="url(#grid2)" />

      {/* monitoring observes everything */}
      {assets.filter((a) => a.id !== "monitoring-node-01").map((a) => {
        const m = byId.get("monitoring-node-01")!;
        return <line key={`m-${a.id}`} x1={m.position.x} y1={m.position.y} x2={a.position.x} y2={a.position.y} stroke="#7C6CFF" strokeOpacity={selected && !hot(a.id) && !hot(m.id) ? 0.05 : 0.2} strokeDasharray="2 6" />;
      })}

      {assets.flatMap((a) =>
        a.dependsOn.map((d) => {
          const t = byId.get(d)!;
          const active = hot(a.id) || hot(d);
          const dx = t.position.x - a.position.x;
          const dy = t.position.y - a.position.y;
          const len = Math.hypot(dx, dy) || 1;
          const sx = a.position.x + (dx / len) * 34;
          const sy = a.position.y + (dy / len) * 34;
          const ex = t.position.x - (dx / len) * 40;
          const ey = t.position.y - (dy / len) * 40;
          return (
            <line key={`${a.id}-${d}`} x1={sx} y1={sy} x2={ex} y2={ey} stroke="#39B8FF" strokeWidth={active ? 1.8 : 1.2} strokeOpacity={selected && !active ? 0.15 : 0.55} markerEnd="url(#arrow)" className={active ? "flow-line" : undefined} />
          );
        }),
      )}

      {assets.map((a) => {
        const Icon = ICONS[a.id] ?? Server;
        const color = SEVERITY_META[a.risk].hex;
        const { x, y } = a.position;
        return (
          <g key={a.id} role="button" tabIndex={0} aria-label={`${a.id}, ${a.type}, risk ${a.risk}`} onClick={() => onSelect(a.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect(a.id))} className="cursor-pointer outline-none" opacity={selected && !hot(a.id) ? 0.55 : 1}>
            <rect x={x - 34} y={y - 28} width={68} height={56} rx={10} fill="#0D1421" stroke={color} strokeWidth={hot(a.id) ? 2.2 : 1.3} />
            <Icon x={x - 11} y={y - 17} width={22} height={22} color={color} strokeWidth={1.6} />
            <text x={x} y={y + 20} textAnchor="middle" fill="#91A2B8" fontSize="9">{a.type.split(" ")[0]}</text>
            <text x={x} y={y + 46} textAnchor="middle" fill="#EDF4FC" fontSize="11" fontWeight="600">{a.id}</text>
          </g>
        );
      })}
    </svg>
  );
}

function AssetDrawer() {
  const router = useRouter();
  const id = useAegisStore((s) => s.selection.asset);
  const close = useAegisStore((s) => s.closeDetail);
  const openDetail = useAegisStore((s) => s.openDetail);
  const clock = useAegisStore((s) => s.clock);
  const asset = useAegisStore((s) => s.assets.find((a) => a.id === id) ?? null);
  const vulns = useAegisStore((s) => s.vulnerabilities);
  const incidents = useAegisStore((s) => s.incidents);
  const events = useAegisStore((s) => s.events);

  const open = asset ? assetOpenVulns(asset.id, vulns) : [];
  const related = asset ? incidents.filter((i) => i.affectedAssets.includes(asset.id) && i.status !== "resolved") : [];
  const recent = asset ? events.filter((e) => e.assetId === asset.id).slice(0, 5) : [];

  return (
    <Drawer
      open={!!asset}
      onClose={() => close("asset")}
      title={asset?.id ?? ""}
      subtitle={asset ? `${asset.type} · ${asset.environment}` : undefined}
      badge={asset && (<><SeverityBadge severity={asset.risk} /><SimTag>Fictional asset</SimTag></>)}
    >
      {asset && (
        <>
          <DrawerSection title="Overview">
            <p className="text-[13px] leading-relaxed text-muted">{asset.description}</p>
            <dl className="mt-4 grid grid-cols-2 gap-4">
              <KeyValue label="Health"><span className={HEALTH_META[asset.health].text}>{HEALTH_META[asset.health].label}</span></KeyValue>
              <KeyValue label="Owner">{asset.owner}</KeyValue>
              <KeyValue label="Address"><span className="font-mono text-xs">{asset.address}</span></KeyValue>
              <KeyValue label="Last activity">{relative(asset.lastActivity, clock)}</KeyValue>
            </dl>
          </DrawerSection>
          <DrawerSection title="Security posture">
            <div className="mb-1 flex justify-between text-xs"><span className="text-muted">Posture score</span><span className="tabular font-semibold" style={{ color: postureColor(asset.posture) }}>{asset.posture}/100</span></div>
            <Meter value={asset.posture} color={postureColor(asset.posture)} label="Security posture" />
          </DrawerSection>
          <DrawerSection title="Dependencies">
            {asset.dependsOn.length === 0 ? <p className="text-[13px] text-dim">No upstream dependencies.</p> : (
              <div className="flex flex-wrap gap-2">
                {asset.dependsOn.map((d) => (<button key={d} type="button" onClick={() => openDetail("asset", d)} className="rounded border border-line bg-raised px-2 py-1 font-mono text-xs hover:border-accent/40">{d}</button>))}
              </div>
            )}
          </DrawerSection>
          <DrawerSection title={`Open vulnerabilities (${open.length})`}>
            {open.length === 0 ? <p className="text-[13px] text-dim">None open.</p> : (
              <ul className="space-y-2">
                {open.map((v) => (
                  <li key={v.id}>
                    <button
                      type="button"
                      onClick={() => {
                        close("asset");
                        openDetail("vulnerability", v.id);
                        router.push("/vulnerabilities");
                      }}
                      className="w-full rounded-md border border-line bg-base/50 p-3 text-left hover:border-accent/40"
                    >
                      <div className="flex items-center justify-between gap-2"><span className="font-mono text-[11px] text-dim">{v.id}</span><SeverityBadge severity={v.severity} /></div>
                      <div className="mt-1 text-[13px] text-fg">{v.title}</div>
                      <div className="mt-1.5"><VulnStatusBadge status={v.status} /></div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </DrawerSection>
          <DrawerSection title="Open incidents">
            {related.length === 0 ? <p className="text-[13px] text-dim">None.</p> : (
              <ul className="space-y-1.5 text-[13px]">{related.map((i) => (<li key={i.id} className="text-muted"><span className="font-mono text-xs text-dim">{i.id}</span> {i.title}</li>))}</ul>
            )}
          </DrawerSection>
          <DrawerSection title="Recent security events">
            {recent.length === 0 ? <p className="text-[13px] text-dim">No recent events.</p> : (
              <ul className="space-y-2">{recent.map((e) => (<li key={e.id} className="flex items-center justify-between gap-3 text-[13px]"><span className="truncate text-muted">{e.category}</span><SeverityBadge severity={e.severity} /></li>))}</ul>
            )}
          </DrawerSection>
        </>
      )}
    </Drawer>
  );
}

export default function InfrastructurePage() {
  const assets = useAegisStore((s) => s.assets);
  const vulns = useAegisStore((s) => s.vulnerabilities);
  const clock = useAegisStore((s) => s.clock);
  const selection = useAegisStore((s) => s.selection.asset);
  const openDetail = useAegisStore((s) => s.openDetail);
  const [hover, setHover] = useState<string | null>(null);
  const counts = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, assetOpenVulns(a.id, vulns).length])), [assets, vulns]);

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <PageHeader title="Infrastructure" subtitle="Inventory, posture and dependencies of the protected demo environment. All assets are fictional." />

      <Panel title="Dependency map" subtitle="Arrows point from a service to what it depends on. Dotted violet lines show monitoring coverage." bodyClassName="p-2">
        <DependencyMap assets={assets} onSelect={(id) => openDetail("asset", id)} selected={hover ?? selection} />
      </Panel>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {assets.map((a) => {
          const Icon = ICONS[a.id] ?? Server;
          const h = HEALTH_META[a.health];
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => openDetail("asset", a.id)}
              onMouseEnter={() => setHover(a.id)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(a.id)}
              onBlur={() => setHover(null)}
              className="rounded-lg border border-line bg-panel/90 p-4 text-left transition-colors hover:border-accent/40"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-md border border-line bg-raised"><Icon className="size-4 text-accent" aria-hidden /></span>
                  <div className="leading-tight">
                    <div className="font-mono text-[13px] font-semibold text-fg">{a.id}</div>
                    <div className="text-[11px] text-dim">{a.type} · {a.environment}</div>
                  </div>
                </div>
                <SeverityBadge severity={a.risk} />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
                <div><div className="text-dim">Health</div><div className={cn("mt-0.5 flex items-center gap-1.5 font-medium", h.text)}><span className={cn("size-1.5 rounded-full", h.dot)} />{h.label}</div></div>
                <div><div className="text-dim">Open vulns</div><div className="tabular mt-0.5 font-medium text-fg">{counts[a.id]}</div></div>
                <div><div className="text-dim">Last seen</div><div className="mt-0.5 text-fg">{relative(a.lastActivity, clock)}</div></div>
              </div>
              <div className="mt-4">
                <div className="mb-1 flex items-center justify-between text-[11px] text-dim"><span className="flex items-center gap-1"><ShieldCheck className="size-3" /> Security posture</span><span className="tabular text-fg">{a.posture}</span></div>
                <Meter value={a.posture} color={postureColor(a.posture)} label={`${a.id} posture`} />
              </div>
            </button>
          );
        })}
      </div>
      <AssetDrawer />
    </div>
  );
}
