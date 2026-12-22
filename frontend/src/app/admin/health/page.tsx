import { RequirePerm } from "@/components/layout/guards";
import { HealthView } from "@/features/admin/ops-views";

export const metadata = { title: "Health" };

export default function Page() {
  return <RequirePerm perm="admin.overview"><HealthView /></RequirePerm>;
}
