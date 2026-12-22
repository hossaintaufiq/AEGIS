import { RequirePerm } from "@/components/layout/guards";
import { SettingsView } from "@/features/settings/settings-view";

export const metadata = { title: "Settings" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  await params;
  return <RequirePerm perm="settings.read"><SettingsView /></RequirePerm>;
}
