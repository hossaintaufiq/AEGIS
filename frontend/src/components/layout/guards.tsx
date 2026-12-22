"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { can, isAdminRole, landingPath, type Permission } from "@/domain/permissions";
import { useSession } from "@/hooks/use-session";
import { authService } from "@/services/auth";
import { useApp } from "@/stores/app-store";
import { AccessDenied } from "@/components/shared/common";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/primitives";
import { Shell } from "./shell";

function PageSkeleton() {
  return <div className="space-y-4 p-8" aria-busy="true" aria-label="Loading"><Skeleton className="h-8 w-64" /><Skeleton className="h-32 w-full" /><Skeleton className="h-64 w-full" /></div>;
}

/** Redirects to sign-in when there is no session. Returns true once a session exists. */
function useRequireSession(): { ready: boolean } {
  const hydrated = useApp((s) => s.hydrated);
  const { session } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (hydrated && !session) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [hydrated, session, router, pathname]);
  return { ready: hydrated && !!session };
}

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const { ready } = useRequireSession();
  const { session, user } = useSession();
  const slugs = useApp((s) => s.db.tenants);
  if (!ready || !session || !user) return <PageSkeleton />;
  if (!isAdminRole(session.role) || session.supportSessionId) {
    const slug = session.tenantId ? slugs.find((t) => t.id === session.tenantId)?.slug ?? null : null;
    return (
      <AccessDenied title="This is the platform admin area" body="Your account belongs to a client organization, so it cannot open the admin portal."
        action={<Button asChild><Link href={landingPath(session.role, slug)}>Go to your workspace</Link></Button>} />
    );
  }
  return <Shell kind="admin" slug={null} name="Platform admin">{children}</Shell>;
}

export function TenantGuard({ slug, children }: { slug: string; children: React.ReactNode }) {
  const { ready } = useRequireSession();
  const { session, user } = useSession();
  const tenants = useApp((s) => s.db.tenants);
  const tenant = tenants.find((t) => t.slug === slug);
  const mismatch = ready && !!tenant && !!session && session.tenantId !== tenant.id;
  const logged = useRef<string | null>(null);

  // A mismatch is both shown to the user and recorded, once per attempt.
  useEffect(() => {
    if (!mismatch || !session) return;
    const key = `${session.userId}:${slug}`;
    if (logged.current === key) return;
    logged.current = key;
    authService.recordCrossTenantAttempt(session.role, session.userId, slug);
  }, [mismatch, session, slug]);

  if (!ready || !session || !user) return <PageSkeleton />;

  if (!tenant) {
    return <AccessDenied title="We could not find that page" body="The address does not match any organization you can open."
      action={<Button asChild><Link href={landingPath(session.role, tenants.find((t) => t.id === session.tenantId)?.slug ?? null)}>Go to your workspace</Link></Button>} />;
  }
  if (mismatch) {
    const admin = isAdminRole(session.role);
    return (
      <AccessDenied title="Access denied" body={admin
        ? "Platform staff see client metadata only. To view this organization's security data, start a support session with a reason, a time limit and read-only access."
        : "You are signed in to a different organization. This attempt has been recorded in the platform audit log."}
        action={admin
          ? <Button asChild><Link href={`/admin/clients/${tenant.id}`}>Open client record</Link></Button>
          : <Button asChild><Link href={landingPath(session.role, tenants.find((t) => t.id === session.tenantId)?.slug ?? null)}>Back to my workspace</Link></Button>} />
    );
  }
  return <Shell kind="client" slug={slug} name={tenant.name}>{children}</Shell>;
}

/** Wraps a page that needs a permission. Role-limited screens fail closed with a clear explanation. */
export function RequirePerm({ perm, children }: { perm: Permission; children: React.ReactNode }) {
  const { session } = useSession();
  if (!session) return null;
  if (!can(session.role, perm)) return <AccessDenied />;
  return <>{children}</>;
}
