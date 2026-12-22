import { RequirePerm } from "@/components/layout/guards";
import { IntegrationsView } from "@/features/integrations/integrations-view";

export const metadata = { title: "Integrations" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <RequirePerm perm="integration.read"><IntegrationsView slug={slug} /></RequirePerm>;
}
