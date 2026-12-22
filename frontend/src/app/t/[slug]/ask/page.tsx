import { RequirePerm } from "@/components/layout/guards";
import { AskView } from "@/features/ask/ask-view";

export const metadata = { title: "Ask AEGIS" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <RequirePerm perm="ask.use"><AskView slug={slug} /></RequirePerm>;
}
