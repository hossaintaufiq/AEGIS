"use client";

import { useMemo } from "react";
import { CircleDot, Clock, FlaskConical } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { MetricCards } from "@/components/dashboard/MetricCards";
import { LiveThreatFeed } from "@/components/dashboard/LiveThreatFeed";
import { AgentCoordinationPanel, PriorityIncidentsPanel, SimulationCta } from "@/components/dashboard/SidePanels";
import { Panel } from "@/components/shared/ui";
import { DetectionTimeline } from "@/components/charts/charts";
import { useAegisStore } from "@/stores/aegis-store";
import { detectionTimeline } from "@/lib/utils/metrics";
import { fmtTime } from "@/lib/utils/format";

export default function OverviewPage() {
  const clock = useAegisStore((s) => s.clock);
  const environment = useAegisStore((s) => s.environment);
  const events = useAegisStore((s) => s.events);
  const degraded = useAegisStore((s) => s.agents.filter((a) => a.status === "degraded").length);
  const hourKey = clock.slice(0, 13);
  // Recompute the hourly buckets only when the hour changes or events change.
  const timeline = useMemo(() => detectionTimeline(events, clock, 12), [events, hourKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <PageHeader
        title="Security Operations Center"
        subtitle="Unified intelligence across your protected infrastructure."
        meta={
          <>
            <span className="flex items-center gap-1.5"><FlaskConical className="size-3.5 text-violet" /> {environment}</span>
            <span className="flex items-center gap-1.5 text-violet">Simulation active</span>
            <span className="flex items-center gap-1.5"><Clock className="size-3.5" /> Last sync <span className="tabular font-mono">{fmtTime(clock)}</span> UTC</span>
            <span className="flex items-center gap-1.5">
              <CircleDot className={`size-3.5 ${degraded ? "text-warn" : "text-ok"}`} />
              {degraded ? `Operational, ${degraded} agent degraded` : "All systems operational"}
            </span>
          </>
        }
      />

      <MetricCards />

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <LiveThreatFeed />
        </div>
        <div className="space-y-4">
          <PriorityIncidentsPanel />
          <AgentCoordinationPanel />
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Detections, last 12 hours" subtitle="Stacked by severity. Simulated telemetry." className="xl:col-span-2">
          <DetectionTimeline data={timeline} />
        </Panel>
        <div className="flex">
          <SimulationCta />
        </div>
      </div>
    </div>
  );
}
