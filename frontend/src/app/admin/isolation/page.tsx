import { RequirePerm } from "@/components/layout/guards";
import { IsolationView } from "@/features/admin/ops-views";

export const metadata = { title: "Tenant isolation" };

export default function Page() {
  return <RequirePerm perm="admin.overview"><IsolationView /></RequirePerm>;
}
