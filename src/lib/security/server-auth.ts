import "server-only";
import type { NextRequest } from "next/server";
import { getServerEnv } from "@/config/env.server";
import { assertPermission, type Permission, type TenantRole } from "@/config/permissions";
import { AppError } from "@/lib/errors/app-error";
import { isTrustedMutationOrigin } from "@/lib/security/csrf";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { TenantContext } from "@/types/domain";

export function extractClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return (fwd.split(",")[0] ?? "unknown").trim();
  return req.headers.get("x-real-ip")?.trim() ?? "unknown";
}

export function assertMutationCsrf(req: NextRequest): void {
  const env = getServerEnv();
  const ok = isTrustedMutationOrigin({
    method: req.method,
    originHeader: req.headers.get("origin"),
    refererHeader: req.headers.get("referer"),
    secFetchSiteHeader: req.headers.get("sec-fetch-site"),
    allowedOrigins: [env.NEXT_PUBLIC_APP_URL],
  });
  if (!ok) {
    throw new AppError({
      code: "FORBIDDEN",
      message: "Cross-origin mutation request blocked.",
      statusCode: 403,
    });
  }
}

/**
 * Verifies authenticated Supabase user via authoritative getUser() call.
 * Users in OTP_PENDING state do NOT possess a Supabase session and receive 401.
 */
export async function requireAuthenticatedUser(): Promise<{
  userId: string;
  email: string;
}> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user || !data.user.email) {
    throw new AppError({
      code: "UNAUTHORIZED",
      message: "Authentication required.",
      statusCode: 401,
    });
  }
  return { userId: data.user.id, email: data.user.email };
}

/**
 * Server-side Tenant & RBAC Resolver.
 * NEVER trusts client-supplied role or membership; queries workspace_members / site_members directly.
 */
export async function requireTenantPermission(params: {
  workspaceId: string;
  siteId?: string;
  permission: Permission;
}): Promise<TenantContext> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const { data: wsMember, error: wsErr } = await supabase
    .from("workspace_members")
    .select("role, status")
    .eq("workspace_id", params.workspaceId)
    .eq("user_id", user.userId)
    .eq("status", "ACTIVE")
    .maybeSingle();

  if (wsErr || !wsMember) {
    throw new AppError({
      code: "FORBIDDEN",
      message: "Workspace membership not found or revoked.",
      statusCode: 403,
    });
  }

  const workspaceRole = wsMember.role as TenantRole;

  if (!params.siteId) {
    assertPermission(workspaceRole, params.permission);
    return {
      userId: user.userId,
      workspaceId: params.workspaceId,
      workspaceRole,
    };
  }

  const { data: siteMember, error: siteErr } = await supabase
    .from("site_members")
    .select("role, status")
    .eq("workspace_id", params.workspaceId)
    .eq("site_id", params.siteId)
    .eq("user_id", user.userId)
    .eq("status", "ACTIVE")
    .maybeSingle();

  if (siteErr || !siteMember) {
    throw new AppError({
      code: "FORBIDDEN",
      message: "Site membership not found or revoked.",
      statusCode: 403,
    });
  }

  const siteRole = siteMember.role as TenantRole;
  assertPermission(siteRole, params.permission);

  return {
    userId: user.userId,
    workspaceId: params.workspaceId,
    workspaceRole,
    siteId: params.siteId,
    siteRole,
  };
}
