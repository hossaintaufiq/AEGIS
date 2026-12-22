"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { landingPath } from "@/domain/permissions";
import { useApp } from "@/stores/app-store";

export default function Home() {
  const router = useRouter();
  const hydrated = useApp((s) => s.hydrated);
  const session = useApp((s) => s.session);
  const tenants = useApp((s) => s.db.tenants);
  useEffect(() => {
    if (!hydrated) return;
    if (!session) { router.replace("/login"); return; }
    router.replace(landingPath(session.role, tenants.find((t) => t.id === session.tenantId)?.slug ?? null));
  }, [hydrated, session, tenants, router]);
  return <p className="p-8 text-sm text-muted" role="status">Loading...</p>;
}
