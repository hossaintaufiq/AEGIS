"use client";

import { useRouter } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import type { SecurityEvent } from "@/types";
import { Drawer, DrawerSection } from "@/components/shared/Drawer";
import { Button, KeyValue, SeverityBadge, SimTag } from "@/components/shared/ui";
import { AGENT_NAMES, EVENT_STATUS_META } from "@/lib/utils/meta";
import { fmtDateTime } from "@/lib/utils/format";
import { useAegisStore } from "@/stores/aegis-store";

export function EventDrawer({ event, onClose }: { event: SecurityEvent | null; onClose: () => void }) {
  const router = useRouter();
  const openDetail = useAegisStore((s) => s.openDetail);
  // Keep the last event rendered while the drawer animates out.
  return (
    <Drawer
      open={!!event}
      onClose={onClose}
      title={event?.category ?? ""}
      subtitle={event ? event.id : undefined}
      badge={event && (<><SeverityBadge severity={event.severity} /><SimTag /></>)}
      footer={
        event?.incidentId ? (
          <Button
            variant="primary"
            onClick={() => {
              openDetail("incident", event.incidentId!);
              router.push("/incidents");
            }}
          >
            Open incident {event.incidentId} <ArrowUpRight className="size-3.5" />
          </Button>
        ) : (
          <p className="text-xs text-dim">Not linked to an incident.</p>
        )
      }
    >
      {event && (
        <>
          <DrawerSection title="Summary">
            <p className="text-[13px] leading-relaxed text-fg">{event.summary}</p>
          </DrawerSection>
          <DrawerSection title="Details">
            <dl className="grid grid-cols-2 gap-4">
              <KeyValue label="Detected">{fmtDateTime(event.timestamp)}</KeyValue>
              <KeyValue label="Status">{EVENT_STATUS_META[event.status].label}</KeyValue>
              <KeyValue label="Affected asset"><span className="font-mono text-xs">{event.assetId}</span></KeyValue>
              <KeyValue label="Detection source">{AGENT_NAMES[event.source]}</KeyValue>
            </dl>
          </DrawerSection>
          <p className="rounded-md border border-violet/25 bg-violet/5 p-3 text-xs text-muted">
            This event was produced by the AEGIS demo simulation engine. No real telemetry or infrastructure is involved.
          </p>
        </>
      )}
    </Drawer>
  );
}
