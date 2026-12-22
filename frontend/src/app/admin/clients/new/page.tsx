import { RequirePerm } from "@/components/layout/guards";
import { NewClient } from "@/features/admin/client-detail";

export const metadata = { title: "New client" };

export default function Page() {
  return <RequirePerm perm="admin.clients.create"><NewClient /></RequirePerm>;
}
