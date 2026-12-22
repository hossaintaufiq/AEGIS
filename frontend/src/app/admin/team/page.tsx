import { RequirePerm } from "@/components/layout/guards";
import { StaffView } from "@/features/admin/staff-settings";

export const metadata = { title: "Platform team" };

export default function Page() {
  return <RequirePerm perm="admin.platform.manage"><StaffView /></RequirePerm>;
}
