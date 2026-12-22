import { RequirePerm } from "@/components/layout/guards";
import { ApprovalsView } from "@/features/approvals/approvals-view";

export const metadata = { title: "Approvals" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <RequirePerm perm="incident.read"><ApprovalsView slug={slug} /></RequirePerm>;
}
