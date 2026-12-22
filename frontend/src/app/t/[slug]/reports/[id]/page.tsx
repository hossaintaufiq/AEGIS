import { RequirePerm } from "@/components/layout/guards";
import { ReportDetailView } from "@/features/reports/reports-view";

export const metadata = { title: "Report" };

export default async function Page({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  return <RequirePerm perm="report.read"><ReportDetailView slug={slug} id={id} /></RequirePerm>;
}
