import { RequirePerm } from "@/components/layout/guards";
import { SimulationView } from "@/features/simulation/simulation-view";

export const metadata = { title: "Simulation lab" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <RequirePerm perm="simulation.run"><SimulationView slug={slug} /></RequirePerm>;
}
