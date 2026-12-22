import { RequirePerm } from "@/components/layout/guards";
import { IntegrationDetailView } from "@/features/integrations/integrations-view";

export const metadata = { title: "Integration" };

export default async function Page({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  return <RequirePerm perm="integration.read"><IntegrationDetailView slug={slug} id={id} /></RequirePerm>;
}
