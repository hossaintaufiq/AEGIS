"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { TenantContext } from "@/domain/context";
import { useApp } from "@/stores/app-store";

const noop = () => () => {};
/** True only after hydration on the client, so server and first client render always match. */
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

export function useSession() {
  const session = useApp((s) => s.session);
  const users = useApp((s) => s.db.users);
  const user = useMemo(() => (session ? users.find((u) => u.id === session.userId) ?? null : null), [session, users]);
  return { session, user };
}

/** Context for client-portal services. Null when signed out or not in a tenant. */
export function useTenantCtx(): TenantContext | null {
  const session = useApp((s) => s.session);
  return useMemo(() => {
    if (!session?.tenantId) return null;
    return { tenantId: session.tenantId, userId: session.userId, role: session.role, ...(session.supportSessionId ? { supportSessionId: session.supportSessionId } : {}) };
  }, [session]);
}
