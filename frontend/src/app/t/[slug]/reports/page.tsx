import { RequirePerm } from "@/components/layout/guards";
import { ReportsView } from "@/features/reports/reports-view";

export const metadata = { title: "Reports" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <RequirePerm perm="report.read"><ReportsView slug={slug} /></RequirePerm>;
}
