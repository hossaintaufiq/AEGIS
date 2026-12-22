"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, FileSearch, ShieldAlert, X } from "lucide-react";
import { Drawer, DrawerSection } from "@/components/shared/Drawer";
import { Button, IncidentStatusBadge, KeyValue, SeverityBadge, SimTag } from "@/components/shared/ui";
import { useAegisStore } from "@/stores/aegis-store";
import { AGENT_NAMES } from "@/lib/utils/meta";
import { cn, fmtDateTime, fmtTime } from "@/lib/utils/format";
import type { Incident, TimelineEntry } from "@/types";

function actorLabel(a: TimelineEntry["actor"]) {
  return a === "user" ? "Operator" : a === "system" ? "System" : AGENT_NAMES[a];
}

function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="space-y-3 border-l border-line pl-4">
      {entries.map((t, i) => (
        <li key={`${t.time}-${i}`} className="relative text-[13px]">
          <span className={cn("absolute -left-[21px] top-1.5 size-2 rounded-full border", t.actor === "user" ? "border-ok bg-ok" : "border-accent bg-raised")} />
          <div className="flex items-center gap-2 text-[11px] text-dim">
            <span className="font-mono">{fmtTime(t.time)}</span>
            <span className="font-medium text-muted">{actorLabel(t.actor)}</span>
          </div>
          <div className="mt-0.5 text-fg">{t.text}</div>
        </li>
      ))}
    </ol>
  );
}

function ApprovalBlock({ incident }: { incident: Incident }) {
  const decide = useAegisStore((s) => s.decideIncident);
  const a = incident.approval;
  if (a === "not-required") {
    return <p className="rounded-md border border-line bg-base/50 p-3 text-[13px] text-muted">No approval required. This incident has no sensitive pending action.</p>;
  }
  if (a === "pending") {
    return (
      <div className="rounded-md border border-warn/30 bg-warn/5 p-3">
        <div className="flex items-center gap-2 text-[13px] font-medium text-warn">
          <ShieldAlert className="size-4" /> Approval required
        </div>
        <p className="mt-1.5 text-[13px] text-muted">Guardian will not act until an operator decides. Approving runs a <strong className="text-fg">simulated</strong> containment; no real system is changed.</p>
        {incident.simulated ? (
          <Link href="/simulation" className="mt-3 inline-flex h-8 items-center rounded-md bg-accent px-3 text-[13px] font-semibold text-base">
            Decide in the Simulation view
          </Link>
        ) : (
          <div className="mt-3 flex gap-2">
            <Button variant="success" onClick={() => decide(incident.id, "approved")}><Check className="size-3.5" /> Approve (simulated)</Button>
            <Button variant="danger" onClick={() => decide(incident.id, "rejected")}><X className="size-3.5" /> Reject</Button>
          </div>
        )}
      </div>
    );
  }
  return (
    <p className={cn("rounded-md border p-3 text-[13px]", a === "approved" ? "border-ok/30 bg-ok/5 text-ok" : "border-crit/30 bg-crit/5 text-crit")}>
      {a === "approved" ? "Approved by operator. Containment executed in simulation only." : "Rejected by operator. Containment was not executed."}
    </p>
  );
}

export function IncidentDrawer() {
  const id = useAegisStore((s) => s.selection.incident);
  const close = useAegisStore((s) => s.closeDetail);
  const incident = useAegisStore((s) => s.incidents.find((i) => i.id === id) ?? null);
  const openDetail = useAegisStore((s) => s.openDetail);
  const router = useRouter();

  return (
    <Drawer
      open={!!incident}
      onClose={() => close("incident")}
      width="max-w-2xl"
      title={incident?.title ?? ""}
      subtitle={incident ? `${incident.id} · detected ${fmtDateTime(incident.detectedAt)}` : undefined}
      badge={incident && (<><SeverityBadge severity={incident.severity} /><IncidentStatusBadge status={incident.status} />{incident.simulated ? <SimTag>Scripted scenario</SimTag> : <SimTag />}</>)}
    >
      {incident && (
        <>
          <DrawerSection title="Overview">
            <p className="text-[13px] leading-relaxed text-muted">{incident.summary}</p>
            <dl className="mt-4 grid grid-cols-2 gap-4">
              <KeyValue label="Primary asset"><span className="font-mono text-xs">{incident.assetId}</span></KeyValue>
              <KeyValue label="Assigned agent">{AGENT_NAMES[incident.assignedAgent]}</KeyValue>
            </dl>
          </DrawerSection>

          <DrawerSection title="Investigation timeline">
            <Timeline entries={incident.timeline} />
          </DrawerSection>

          <DrawerSection title="Evidence">
            <ul className="space-y-2">
              {incident.evidence.map((e, i) => (
                <li key={`${e.label}-${i}`} className="flex gap-3 rounded-md border border-line bg-base/50 p-3">
                  <FileSearch className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                  <div>
                    <div className="text-[13px] font-medium text-fg">{e.label}</div>
                    <div className="text-[13px] text-muted">{e.detail}</div>
                    <div className="mt-1 text-[11px] text-dim">Source: {e.source}</div>
                  </div>
                </li>
              ))}
            </ul>
          </DrawerSection>

          <DrawerSection title="Affected assets">
            <div className="flex flex-wrap gap-2">
              {incident.affectedAssets.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => {
                    close("incident");
                    openDetail("asset", a);
                    router.push("/infrastructure");
                  }}
                  className="rounded border border-line bg-raised px-2 py-1 font-mono text-xs text-fg hover:border-accent/40"
                  title="Open on the Infrastructure page"
                >
                  {a}
                </button>
              ))}
            </div>
          </DrawerSection>

          <DrawerSection title="Involved agents">
            <div className="flex flex-wrap gap-2">
              {incident.involvedAgents.map((a) => (
                <span key={a} className="rounded border border-line bg-raised px-2 py-1 text-xs text-fg">{AGENT_NAMES[a]}</span>
              ))}
            </div>
          </DrawerSection>

          <DrawerSection title="Investigation findings">
            <ul className="list-disc space-y-1.5 pl-4 text-[13px] text-muted marker:text-dim">
              {incident.findings.map((f, i) => (<li key={i}>{f}</li>))}
            </ul>
          </DrawerSection>

          <DrawerSection title="Recommended response">
            <p className="text-[13px] leading-relaxed text-fg">{incident.recommendedResponse}</p>
          </DrawerSection>

          <DrawerSection title="Response approval">
            <ApprovalBlock incident={incident} />
          </DrawerSection>

          <DrawerSection title="Audit history">
            <Timeline entries={incident.audit} />
          </DrawerSection>
        </>
      )}
    </Drawer>
  );
}
