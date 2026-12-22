"use client";

import { CheckCircle2 } from "lucide-react";
import { useTenantCtx } from "@/hooks/use-session";
import { useService } from "@/hooks/use-service";
import { approvalService } from "@/services/approvals";
import { EmptyState, ErrorPanel, PageHeader } from "@/components/shared/common";
import { Skeleton } from "@/components/ui/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ActionCard } from "./action-card";

export function ApprovalsView({ slug }: { slug: string }) {
  const ctx = useTenantCtx()!;
  const queue = useService(() => approvalService.queue(ctx), [ctx.tenantId, ctx.userId]);
  const hist = useService(() => approvalService.history(ctx), [ctx.tenantId, ctx.userId]);
  const error = queue.error ?? hist.error;
  return (
    <>
      <PageHeader title="Approvals" description="AEGIS proposes, a person decides. Policy sets who has to sign off. Nobody can approve their own request." />
      {error && !queue.data ? <ErrorPanel error={error} onRetry={queue.reload} /> : (
        <Tabs defaultValue="waiting">
          <TabsList><TabsTrigger value="waiting">Waiting{queue.data ? ` (${queue.data.length})` : ""}</TabsTrigger><TabsTrigger value="history">Decided{hist.data ? ` (${hist.data.length})` : ""}</TabsTrigger></TabsList>
          <TabsContent value="waiting">
            {!queue.data ? <div className="space-y-3"><Skeleton className="h-44" /><Skeleton className="h-44" /></div>
              : queue.data.length === 0 ? <EmptyState icon={CheckCircle2} title="Nothing is waiting" body="When an agent or analyst proposes an action that policy says needs a person, it appears here." />
              : <div className="space-y-3">{queue.data.map((a) => <ActionCard key={a.id} action={a} incidentHref={`/t/${slug}/incidents/${a.incidentId}`} incidentTitle={a.incidentTitle} minutesLeft={a.minutesLeft} />)}</div>}
          </TabsContent>
          <TabsContent value="history">
            {!hist.data ? <Skeleton className="h-44" /> : hist.data.length === 0 ? <EmptyState title="No decisions yet" /> : <div className="space-y-3">{hist.data.map((a) => <ActionCard key={a.id} action={a} incidentHref={`/t/${slug}/incidents/${a.incidentId}`} />)}</div>}
          </TabsContent>
        </Tabs>
      )}
    </>
  );
}
