import { Suspense } from "react";
import { RequirePerm } from "@/components/layout/guards";
import { AssetsView } from "@/features/assets/assets-view";

export const metadata = { title: "Assets" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <RequirePerm perm="incident.read"><Suspense><AssetsView slug={slug} /></Suspense></RequirePerm>;
}
