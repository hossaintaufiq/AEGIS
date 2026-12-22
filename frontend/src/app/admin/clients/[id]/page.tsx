import { RequirePerm } from "@/components/layout/guards";
import { ClientDetail } from "@/features/admin/client-detail";

export const metadata = { title: "Client" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RequirePerm perm="admin.clients.read"><ClientDetail id={id} /></RequirePerm>;
}
