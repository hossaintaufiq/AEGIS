import { RequirePerm } from "@/components/layout/guards";
import { AgentOps } from "@/features/admin/ops-views";

export const metadata = { title: "Agent operations" };

export default function Page() {
  return <RequirePerm perm="admin.agents"><AgentOps /></RequirePerm>;
}
