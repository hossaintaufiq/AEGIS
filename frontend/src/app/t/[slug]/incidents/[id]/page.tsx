import { RequirePerm } from "@/components/layout/guards";
import { IncidentDetailView } from "@/features/incidents/incident-detail";

export const metadata = { title: "Incident" };

export default async function Page({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  return <RequirePerm perm="incident.read"><IncidentDetailView slug={slug} id={id} /></RequirePerm>;
}
