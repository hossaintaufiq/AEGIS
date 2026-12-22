import { Suspense } from "react";
import { RequirePerm } from "@/components/layout/guards";
import { ClientsList } from "@/features/admin/overview-clients";

export const metadata = { title: "Clients" };

export default function Page() {
  return <RequirePerm perm="admin.clients.read"><Suspense><ClientsList /></Suspense></RequirePerm>;
}
