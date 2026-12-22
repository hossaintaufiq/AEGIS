import { RequirePerm } from "@/components/layout/guards";
import { AssetDetailView } from "@/features/assets/assets-view";

export const metadata = { title: "Asset" };

export default async function Page({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  return <RequirePerm perm="incident.read"><AssetDetailView slug={slug} id={id} /></RequirePerm>;
}
