import { RequirePerm } from "@/components/layout/guards";
import { BillingView } from "@/features/admin/ops-views";

export const metadata = { title: "Billing" };

export default function Page() {
  return <RequirePerm perm="admin.billing"><BillingView /></RequirePerm>;
}
