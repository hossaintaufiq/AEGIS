import { RequirePerm } from "@/components/layout/guards";
import { TeamView } from "@/features/team/team-view";

export const metadata = { title: "Team" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  await params;
  return <RequirePerm perm="team.read"><TeamView /></RequirePerm>;
}
