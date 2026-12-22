import { RequirePerm } from "@/components/layout/guards";
import { UsageView } from "@/features/admin/ops-views";

export const metadata = { title: "Usage" };

export default function Page() {
  return <RequirePerm perm="admin.overview"><UsageView /></RequirePerm>;
}
