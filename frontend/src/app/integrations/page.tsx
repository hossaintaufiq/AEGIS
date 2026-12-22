"use client";

import { useState } from "react";
import { Check, CircleDashed, Clock, FileCheck2, Lock } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button, Panel, SimTag } from "@/components/shared/ui";
import { Modal } from "@/components/shared/Modal";
import { useAegisStore } from "@/stores/aegis-store";
import { ACTION_PERMISSIONS, INTEGRATION_SOURCES, PAPERWORK, TRUST_LADDER, type ActionPermission, type ConnectionStatus } from "@/lib/data/integrations";
import { AGENT_NAMES } from "@/lib/utils/meta";
import { cn } from "@/lib/utils/format";

const STATUS: Record<ConnectionStatus, { label: string; chip: string; icon: typeof Check }> = {
  connected: { label: "Connected", chip: "border-ok/30 bg-ok/10 text-ok", icon: Check },
  pending: { label: "Awaiting first data", chip: "border-warn/30 bg-warn/10 text-warn", icon: Clock },
  "not-started": { label: "Not started", chip: "border-muted/30 bg-muted/10 text-muted", icon: CircleDashed },
};

export default function IntegrationsPage() {
  const permissions = useAegisStore((s) => s.actionPermissions);
  const setPermission = useAegisStore((s) => s.setActionPermission);
  const [confirm, setConfirm] = useState<ActionPermission | null>(null);
  const [done, setDone] = useState<Record<string, boolean>>(() => Object.fromEntries(PAPERWORK.map((p) => [p.id, p.done])));

  const connected = INTEGRATION_SOURCES.filter((s) => s.status === "connected").length;
  const paperworkDone = PAPERWORK.filter((p) => done[p.id]).length;
  const readyForActions = paperworkDone === PAPERWORK.length;
  // Stage reached in the trust ladder, derived from the connection state and paperwork above.
  const ok = (ids: string[]) => ids.every((id) => INTEGRATION_SOURCES.find((s) => s.id === id)?.status === "connected");
  let stage = readyForActions ? 2 : 0;
  if (readyForActions && ok(["cloud", "identity"])) stage = 3;
  if (stage === 3 && ok(["shipper", "sdk"])) stage = 4;
  if (stage === 4 && ok(["security-tools"])) stage = 5;

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <PageHeader
        title="Integrations"
        subtitle="What a client provides to AEGIS, what each input feeds, and which response actions are allowed. Fictional demo client."
        meta={
          <>
            <span><span className="tabular font-medium text-fg">{connected}</span> of {INTEGRATION_SOURCES.length} data sources connected</span>
            <span><span className="tabular font-medium text-fg">{paperworkDone}</span> of {PAPERWORK.length} onboarding items complete</span>
          </>
        }
      />

      <Panel title="Onboarding trust ladder" subtitle="AEGIS starts read-only. Actions are enabled last, one at a time.">
        <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-7">
          {TRUST_LADDER.map((step, i) => {
            const state = i < stage ? "done" : i === stage ? "current" : "todo";
            return (
              <li key={step} className={cn("rounded-md border p-2.5 text-xs", state === "done" && "border-ok/30 bg-ok/5 text-fg", state === "current" && "border-accent/40 bg-accent/5 text-fg", state === "todo" && "border-line text-dim")}>
                <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
                  {state === "done" ? <Check className="size-3 text-ok" /> : state === "current" ? <Clock className="size-3 text-accent" /> : <Lock className="size-3" />}
                  Step {i + 1}
                </div>
                {step}
              </li>
            );
          })}
        </ol>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-5">
        <div className="space-y-3 xl:col-span-3">
          {INTEGRATION_SOURCES.map((src) => {
            const st = STATUS[src.status];
            const Icon = st.icon;
            return (
              <section key={src.id} className="rounded-lg border border-line bg-panel/90 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-dim">{src.category}</div>
                    <h2 className="text-[14px] font-semibold text-fg">{src.name}</h2>
                  </div>
                  <span className={cn("inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[11px] font-medium", st.chip)}><Icon className="size-3" aria-hidden />{st.label}</span>
                </div>
                <p className="mt-1 text-xs text-muted">{src.detail}</p>
                <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
                  <div><dt className="text-dim">Access</dt><dd className="mt-0.5 text-fg">{src.access}</dd></div>
                  <div className="sm:col-span-2"><dt className="text-dim">Data provided</dt><dd className="mt-0.5 text-fg">{src.provides.join(" · ")}</dd></div>
                </dl>
                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-dim">
                  Feeds
                  {src.consumers.map((a) => (<span key={a} className="rounded border border-line bg-raised px-1.5 py-0.5 text-muted">{AGENT_NAMES[a]}</span>))}
                </div>
              </section>
            );
          })}
        </div>

        <div className="space-y-4 xl:col-span-2">
          <Panel title="Limited action permissions" subtitle="Separate from read access. Off by default." actions={<SimTag />}>
            <ul className="space-y-3">
              {ACTION_PERMISSIONS.map((a) => {
                const on = !!permissions[a.id];
                return (
                  <li key={a.id} className="flex items-start justify-between gap-4 rounded-md border border-line bg-base/50 p-3">
                    <div>
                      <div className="text-[13px] font-medium text-fg">{a.name}</div>
                      <p className="mt-0.5 text-xs text-muted">{a.description}</p>
                      <p className="mt-1 text-[11px] text-dim">Rollback: {a.rollback}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={`${a.name} permission`}
                      disabled={!readyForActions && !on}
                      title={!readyForActions && !on ? "Complete the paperwork first" : undefined}
                      onClick={() => (on ? setPermission(a.id, a.name, false) : setConfirm(a))}
                      className={cn("relative mt-0.5 h-5 w-9 shrink-0 rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-40", on ? "border-accent bg-accent/80" : "border-line bg-raised")}
                    >
                      <span className={cn("absolute top-0.5 size-3.5 rounded-full bg-white transition-all", on ? "left-[18px]" : "left-0.5")} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-[11px] text-dim">
              {readyForActions ? "Even when enabled, actions still follow the client's approval policy." : "Locked until every onboarding item below is complete."}
            </p>
          </Panel>

          <Panel title="Paperwork and policy" subtitle="Required before data is processed. Select an item to mark it complete (demo)." actions={<FileCheck2 className="size-4 text-dim" aria-hidden />}>
            <ul className="space-y-2.5">
              {PAPERWORK.map((p) => (
                <li key={p.id}>
                  <button type="button" role="checkbox" aria-checked={done[p.id]} onClick={() => setDone((d) => ({ ...d, [p.id]: !d[p.id] }))} className="flex w-full gap-2.5 rounded-md p-1 text-left hover:bg-raised/60">
                    <span className={cn("mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border", done[p.id] ? "border-ok bg-ok/20 text-ok" : "border-line text-transparent")} aria-hidden><Check className="size-3" /></span>
                    <span>
                      <span className={cn("block text-[13px]", done[p.id] ? "text-fg" : "text-muted")}>{p.title}</span>
                      <span className="block text-xs text-dim">{p.detail}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={`Enable: ${confirm?.name ?? ""}`}
        footer={<><Button onClick={() => setConfirm(null)}>Cancel</Button><Button variant="primary" onClick={() => { if (confirm) setPermission(confirm.id, confirm.name, true); setConfirm(null); }}>Enable (simulated)</Button></>}
      >
        <p className="text-[13px] text-muted">{confirm?.description} Guardian may then propose this action, but it will still require approval under the client&apos;s policy. This is a demo toggle and uses no real credential.</p>
      </Modal>
    </div>
  );
}
