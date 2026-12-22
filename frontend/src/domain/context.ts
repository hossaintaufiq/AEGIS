import type { Role } from "./schemas";

/**
 * Every client service takes a TenantContext as its first argument. There is no overload
 * without one, so calling a client service without a tenant is a compile-time error.
 */
export interface TenantContext {
  readonly tenantId: string;
  readonly userId: string;
  readonly role: Role;
  /** Set when a platform admin is viewing through a time-boxed, read-only support session. */
  readonly supportSessionId?: string;
}

export interface AdminContext {
  readonly userId: string;
  readonly role: "super_admin" | "platform_support";
}

export type ServiceErrorCode = "not_found" | "forbidden" | "invalid" | "conflict" | "support_session_expired";

export class ServiceError extends Error {
  constructor(public readonly code: ServiceErrorCode, message?: string) {
    super(message ?? code);
    this.name = "ServiceError";
  }
}

/** Unknown IDs and other tenants' IDs both produce this exact error, so existence never leaks. */
export const notFound = () => new ServiceError("not_found", "Not found");
