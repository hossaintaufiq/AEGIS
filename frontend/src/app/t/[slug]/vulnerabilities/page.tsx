import { Suspense } from "react";
import { RequirePerm } from "@/components/layout/guards";
import { VulnsView } from "@/features/vulns/vulns-view";

export const metadata = { title: "Vulnerabilities" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <RequirePerm perm="incident.read"><Suspense><VulnsView slug={slug} /></Suspense></RequirePerm>;
}
