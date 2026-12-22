import { TenantGuard } from "@/components/layout/guards";

export default async function TenantLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <TenantGuard slug={slug}>{children}</TenantGuard>;
}
