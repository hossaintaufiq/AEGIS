import { RequirePerm } from "@/components/layout/guards";
import { PoliciesView } from "@/features/policies/policies-view";

export const metadata = { title: "Policies" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  await params;
  return <RequirePerm perm="policy.read"><PoliciesView /></RequirePerm>;
}
