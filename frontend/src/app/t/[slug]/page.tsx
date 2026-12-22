import { RequirePerm } from "@/components/layout/guards";
import { OverviewView } from "@/features/overview/overview-view";

export const metadata = { title: "Overview" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <RequirePerm perm="incident.read"><OverviewView slug={slug} /></RequirePerm>;
}
