import { RequirePerm } from "@/components/layout/guards";
import { PlatformSettingsView } from "@/features/admin/staff-settings";

export const metadata = { title: "Platform settings" };

export default function Page() {
  return <RequirePerm perm="admin.platform.manage"><PlatformSettingsView /></RequirePerm>;
}
