import type { Metadata } from "next";
import { Landing } from "@/features/marketing/landing";

export const metadata: Metadata = {
  title: { absolute: "AEGIS: AI hunts the attack. You give the order." },
  description: "AEGIS investigates attacks with a team of AI agents, cites real events for every claim and waits for your approval before anything changes.",
};

export default function Home() {
  return <Landing />;
}
