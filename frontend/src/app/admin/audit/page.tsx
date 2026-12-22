import { RequirePerm } from "@/components/layout/guards";
import { PlatformAudit } from "@/features/admin/ops-views";

export const metadata = { title: "Platform audit" };

export default function Page() {
  return <RequirePerm perm="admin.overview"><PlatformAudit /></RequirePerm>;
}
