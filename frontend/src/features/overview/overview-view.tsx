"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, CircleSlash, OctagonX, PlugZap, Rocket } from "lucide-react";
import { useTenantCtx } from "@/hooks/use-session";
import { useService } from "@/hooks/use-service";
import { overviewService } from "@/services/workspace";
import { useApp } from "@/stores/app-store";
import { Badge, SeverityBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Skeleton } from "@/components/ui/primitives";
import { Donut, SEV_COLOR, TrendChart } from "@/components/charts/charts";
import { EmptyState, ErrorPanel, Meter, PageHeader, Stat } from "@/components/shared/common";
import { SEVERITY_ORDER } from "@/lib/selectors";
import { fmtAgo } from "@/lib/format";
import { fmtNumber } from "@/lib/utils";
import { AGENTS } from "@/config/agents";

const STATUS_TONE = { connected: "ok", degraded: "warn", disconnected: "neutral", pending: "info" } as const;

export function OverviewView({ slug }: { slug: string }) {
  const ctx = useTenantCtx()!;
  const clock = useApp((s) => s.clock);
  const tenant = useApp((s) => s.db.tenants.find((t) => t.id === ctx.tenantId)!);
  const { data, error, loading, reload } = useService(() => overviewService.get(ctx), [ctx.tenantId, ctx.role]);
  const base = `/t/${slug}`;

  if (error && !data) return <ErrorPanel error={error} onRetry={reload} />;
  if (loading || !data) return <div className="space-y-4" aria-busy="true" aria-label="Loading overview"><Skeleton className="h-10 w-72" /><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div><Skeleton className="h-64" /></div>;

  if (!data.hasData) {
    return (
      <>
        <PageHeader title="Welcome to AEGIS" description={`${tenant.name} is set up but no data is flowing yet.`} />
        <EmptyState icon={Rocket} title="Connect your first data source" body="AEGIS starts watching as soon as one source is connected. Follow the checklist to get ready in about 20 minutes." action={<Button variant="primary" asChild><Link href={`${base}/integrations`}>Connect a source</Link></Button>} />
        <Onboarding done={data.onboardingDone} base={base} />
      </>
    );
  }

  const sevData = SEVERITY_ORDER.map((s) => ({ name: s[0].toUpperCase() + s.slice(1), value: data.bySeverity[s], color: SEV_COLOR[s] }));
  const trouble = data.integrations.filter((i) => i.status !== "connected");

  return (
    <>
      <PageHeader title="Security overview" description={`What AEGIS has seen and done for ${tenant.name}. Updated ${fmtAgo(clock, clock)}.`} />

      {data.killSwitch && (
        <div role="alert" className="mb-4 flex items-center gap-3 rounded-xl border border-crit/50 bg-crit-soft px-4 py-3 text-sm text-crit"><OctagonX className="size-5 shrink-0" aria-hidden /><span className="font-medium">Kill switch is on.</span> All agent actions are stopped until a Client Admin turns it off.<Link href={`${base}/policies`} className="ml-auto underline">Policies</Link></div>
      )}
      {tenant.status === "degraded" && trouble.length > 0 && (
        <div role="status" className="mb-4 flex items-center gap-3 rounded-xl border border-warn/50 bg-warn-soft px-4 py-3 text-sm text-warn"><PlugZap className="size-5 shrink-0" aria-hidden /><span><strong>{trouble[0].name}</strong> is {trouble[0].status}. Detection coverage is reduced until it recovers.</span><Link href={`${base}/integrations`} className="ml-auto underline">Fix it</Link></div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Posture score" value={<span>{data.posture.score}<span className="text-base text-dim"> / 100</span></span>} tone={data.posture.score >= 80 ? "ok" : data.posture.score >= 60 ? "warn" : "crit"} sub="Explained below" />
        <Stat label="Open incidents" value={data.open} sub={`${data.bySeverity.critical} critical, ${data.bySeverity.high} high`} tone={data.bySeverity.critical ? "crit" : undefined} href={`${base}/incidents`} />
        <Stat label="Waiting for approval" value={data.pending} tone={data.pending ? "warn" : undefined} sub={data.pending ? "A person must decide" : "Nothing waiting"} href={`${base}/approvals`} />
        <Stat label="Mean time to triage" value={`${data.mttt} min`} sub={`${fmtNumber(data.events30)} events in 30 days`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Incidents opened, last 30 days" description="Counted from the incident list, so it matches every other screen." />
          <div className="p-4"><TrendChart data={data.trend} xKey="day" yKey="incidents" label="Area chart of incidents opened per day over the last 30 days" /></div>
        </Card>
        <Card>
          <CardHeader title="Open incidents by severity" />
          <div className="p-4"><Donut data={sevData} label={`Open incidents by severity: ${sevData.map((d) => `${d.value} ${d.name}`).join(", ")}`} /></div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Why the score is what it is" description="Points taken off 100, from live counts." />
          <ul className="space-y-2.5 p-4 text-sm">
            {data.posture.parts.map((p) => (
              <li key={p.label} className="flex items-center justify-between gap-3"><span className="text-muted">{p.label} <span className="tabular text-dim">({p.count})</span></span><span className={p.penalty ? "tabular font-medium text-warn" : "tabular text-dim"}>{p.penalty ? `-${p.penalty}` : "0"}</span></li>
            ))}
          </ul>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="From events to action" description="How much AEGIS filtered before a person had to look." />
          <ul className="space-y-3 p-4">
            {data.funnel.map((f, i) => (
              <li key={f.label}><div className="mb-1 flex items-baseline justify-between text-sm"><span className="text-muted">{f.label}</span><span className="tabular font-medium">{fmtNumber(f.value)}</span></div>
                <Meter label={f.label} value={i === 0 ? 100 : Math.max(2, (Math.log10(f.value + 1) / Math.log10(data.funnel[0].value + 1)) * 100)} tone={i === data.funnel.length - 1 ? "ok" : "accent"} /></li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Agents" action={<Link href={`${base}/agents`} className="text-xs text-accent hover:underline">All agents</Link>} />
          <ul className="divide-y divide-line">
            {data.agents.map((a) => (
              <li key={a.key} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className={`size-2 rounded-full ${a.status === "working" ? "bg-ok pulse-dot" : a.status === "idle" ? "bg-dim" : a.status === "waiting" ? "bg-warn" : "bg-crit"}`} aria-hidden />
                <Link href={`${base}/agents/${a.key}`} className="font-medium hover:underline">{AGENTS[a.key].name}</Link>
                <span className="ml-auto text-xs text-muted capitalize">{a.status}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Integrations" action={<Link href={`${base}/integrations`} className="text-xs text-accent hover:underline">Manage</Link>} />
          <ul className="divide-y divide-line">
            {data.integrations.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">No integrations yet.</li>}
            {data.integrations.map((i) => (
              <li key={i.id} className="flex items-center gap-2 px-4 py-2.5 text-sm"><span className="truncate">{i.name}</span><span className="ml-auto"><Badge tone={STATUS_TONE[i.status]} dot>{i.status}</Badge></span></li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Highest-risk assets" action={<Link href={`${base}/assets`} className="text-xs text-accent hover:underline">All assets</Link>} />
          <ul className="divide-y divide-line">
            {data.topAssets.map((a) => (
              <li key={a.asset.id} className="px-4 py-2.5 text-sm"><div className="flex items-center justify-between gap-2"><Link href={`${base}/assets/${a.asset.id}`} className="truncate font-medium hover:underline">{a.asset.name}</Link><span className="tabular text-xs text-muted">risk {a.asset.riskScore}</span></div>
                <p className="mt-0.5 text-xs text-dim">{a.openIncidents} open incidents, {a.openVulns} open vulnerabilities</p></li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader title="Latest events" action={<Link href={`${base}/events`} className="inline-flex items-center gap-1 text-xs text-accent hover:underline">Search events <ArrowRight className="size-3" aria-hidden /></Link>} />
        <ul className="divide-y divide-line">
          {data.recent.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm"><span className="tabular w-24 shrink-0 text-xs text-dim">{fmtAgo(e.ts, clock)}</span><span className="font-medium capitalize">{e.type.replace(/_/g, " ")}</span><span className="text-muted">{e.actor}</span><span className="font-mono text-xs text-dim">{e.ip}</span><span className="ml-auto"><SeverityBadge severity={e.severity} /></span></li>
          ))}
        </ul>
      </Card>

      {Object.values(data.onboardingDone).some((v) => !v) && <Onboarding done={data.onboardingDone} base={base} />}
    </>
  );
}

const STEPS: { key: string; label: string; body: string; href: string }[] = [
  { key: "source", label: "Connect a data source", body: "Cloud, identity or logs, read-only.", href: "integrations" },
  { key: "assets", label: "Confirm your assets", body: "Mark which systems are critical.", href: "assets" },
  { key: "policy", label: "Review the approval policy", body: "Decide what needs a person.", href: "policies" },
  { key: "team", label: "Invite your team", body: "Analysts, approvers and an auditor.", href: "team" },
  { key: "simulate", label: "Run a safe simulation", body: "See the whole flow with no real action.", href: "simulation" },
];

export function Onboarding({ done, base }: { done: Record<string, boolean>; base: string }) {
  const count = STEPS.filter((s) => done[s.key]).length;
  return (
    <Card className="mt-6">
      <CardHeader title="Getting started" description={`${count} of ${STEPS.length} steps done`} />
      <ul className="divide-y divide-line">
        {STEPS.map((s) => (
          <li key={s.key} className="flex items-center gap-3 px-4 py-3 text-sm">
            {done[s.key] ? <CheckCircle2 className="size-5 shrink-0 text-ok" aria-label="Done" /> : <CircleSlash className="size-5 shrink-0 text-dim" aria-label="Not done" />}
            <div className="min-w-0 flex-1"><p className="font-medium">{s.label}</p><p className="text-xs text-muted">{s.body}</p></div>
            {!done[s.key] && <Button size="sm" variant="outline" asChild><Link href={`${base}/${s.href}`}>Start</Link></Button>}
          </li>
        ))}
      </ul>
      {count < STEPS.length && <div className="border-t border-line px-4 py-2 text-xs text-dim"><AlertTriangle className="mr-1 inline size-3" aria-hidden />Nothing here can change a real system. Action permissions stay off until you switch them on.</div>}
    </Card>
  );
}
