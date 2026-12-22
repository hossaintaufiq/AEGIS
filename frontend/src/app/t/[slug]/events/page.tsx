import { Suspense } from "react";
import { RequirePerm } from "@/components/layout/guards";
import { EventsView } from "@/features/events/events-view";

export const metadata = { title: "Events" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  await params;
  return <RequirePerm perm="incident.read"><Suspense><EventsView /></Suspense></RequirePerm>;
}
