import { RequirePerm } from "@/components/layout/guards";
import { VulnDetailView } from "@/features/vulns/vulns-view";

export const metadata = { title: "Vulnerability" };

export default async function Page({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  return <RequirePerm perm="incident.read"><VulnDetailView slug={slug} id={id} /></RequirePerm>;
}
