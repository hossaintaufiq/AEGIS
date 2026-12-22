import { RequirePerm } from "@/components/layout/guards";
import { TemplatesView } from "@/features/admin/ops-views";

export const metadata = { title: "Templates" };

export default function Page() {
  return <RequirePerm perm="admin.platform.manage"><TemplatesView /></RequirePerm>;
}
