import { RequirePerm } from "@/components/layout/guards";
import { AdminOverview } from "@/features/admin/overview-clients";

export const metadata = { title: "Platform overview" };

export default function Page() {
  return <RequirePerm perm="admin.overview"><AdminOverview /></RequirePerm>;
}
