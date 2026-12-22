"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button, Panel } from "@/components/shared/ui";
import { Modal } from "@/components/shared/Modal";
import { ENVIRONMENTS, useAegisStore } from "@/stores/aegis-store";
import { cn } from "@/lib/utils/format";

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <div className="flex items-center justify-between gap-6 py-3">
      <div>
        <div className="text-[13px] font-medium text-fg">{label}</div>
        <div className="text-xs text-muted">{hint}</div>
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn("relative h-5 w-9 shrink-0 rounded-full border transition-colors", checked ? "border-accent bg-accent/80" : "border-line bg-raised")}>
        <span className={cn("absolute top-0.5 size-3.5 rounded-full bg-white transition-all", checked ? "left-[18px]" : "left-0.5")} />
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const ui = useAegisStore((s) => s.ui);
  const setUi = useAegisStore((s) => s.setUi);
  const environment = useAegisStore((s) => s.environment);
  const setEnvironment = useAegisStore((s) => s.setEnvironment);
  const paused = useAegisStore((s) => s.paused);
  const togglePause = useAegisStore((s) => s.togglePause);
  const reset = useAegisStore((s) => s.resetDemo);
  const [confirm, setConfirm] = useState(false);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Settings" subtitle="Demo preferences. Nothing here affects real infrastructure." />

      <Panel title="Environment" subtitle="Switch the labeled demo environment. All environments use the same simulated dataset.">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Environment">
          {ENVIRONMENTS.map((env) => (
            <button key={env} type="button" role="radio" aria-checked={env === environment} onClick={() => setEnvironment(env)} className={cn("rounded-md border px-3 py-1.5 text-[13px] transition-colors", env === environment ? "border-accent bg-accent/10 text-accent" : "border-line text-muted hover:text-fg")}>
              {env}
            </button>
          ))}
        </div>
      </Panel>

      <Panel title="Simulation" bodyClassName="divide-y divide-line py-1">
        <Toggle checked={!paused} onChange={togglePause} label="Live telemetry stream" hint="Generates simulated security events on a deterministic schedule." />
        <Toggle checked={ui.notifyHigh} onChange={(v) => setUi({ notifyHigh: v })} label="Notify on High and Critical events" hint="Adds a notification when a severe simulated event is detected." />
        <Toggle checked={ui.reduceMotion} onChange={(v) => setUi({ reduceMotion: v })} label="Reduce motion" hint="Disables flowing lines and pulsing indicators." />
      </Panel>

      <Panel title="Safety policy" subtitle="Fixed in this demo">
        <ul className="list-disc space-y-1.5 pl-4 text-[13px] text-muted marker:text-dim">
          <li>All sensitive response actions require explicit operator approval.</li>
          <li>All response actions are simulated and never contact a real system.</li>
          <li>All telemetry, assets, vulnerabilities and indicators are fictional.</li>
        </ul>
      </Panel>

      <Panel title="Reset demo data" subtitle="Restores the original dataset, clock and scenarios.">
        <Button variant="danger" onClick={() => setConfirm(true)}><RotateCcw className="size-3.5" /> Reset demo</Button>
      </Panel>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Reset the demo?" footer={<><Button onClick={() => setConfirm(false)}>Cancel</Button><Button variant="danger" onClick={() => { reset(); setConfirm(false); }}>Reset</Button></>}>
        <p className="text-[13px] text-muted">This restores all simulated data to its starting state, including incidents, approvals and audit entries created during this session.</p>
      </Modal>
    </div>
  );
}
