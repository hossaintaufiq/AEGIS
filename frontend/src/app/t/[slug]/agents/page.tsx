import { RequirePerm } from "@/components/layout/guards";
import { AgentsView } from "@/features/agents/agents-view";

export const metadata = { title: "AI agents" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <RequirePerm perm="incident.read"><AgentsView slug={slug} /></RequirePerm>;
}
