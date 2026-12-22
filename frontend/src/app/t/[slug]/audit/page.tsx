import { Suspense } from "react";
import { RequirePerm } from "@/components/layout/guards";
import { AuditView } from "@/features/audit/audit-view";

export const metadata = { title: "Audit log" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  await params;
  return <RequirePerm perm="audit.read"><Suspense><AuditView /></Suspense></RequirePerm>;
}
