import { RequirePerm } from "@/components/layout/guards";
import { AgentDetailView } from "@/features/agents/agents-view";

export const metadata = { title: "Agent" };

export default async function Page({ params }: { params: Promise<{ slug: string; key: string }> }) {
  const { slug, key } = await params;
  return <RequirePerm perm="incident.read"><AgentDetailView slug={slug} keyName={key} /></RequirePerm>;
}
