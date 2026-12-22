import { RequirePerm } from "@/components/layout/guards";
import { IntelView } from "@/features/intel/intel-view";

export const metadata = { title: "Threat intelligence" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <RequirePerm perm="incident.read"><IntelView slug={slug} /></RequirePerm>;
}
