import { Suspense } from "react";
import { RequirePerm } from "@/components/layout/guards";
import { IncidentsView } from "@/features/incidents/incidents-view";

export const metadata = { title: "Incidents" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <RequirePerm perm="incident.read"><Suspense><IncidentsView slug={slug} /></Suspense></RequirePerm>;
}
