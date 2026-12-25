import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { writeAuditLog } from "@/lib/security/audit-log";
import { normalizeHostname } from "@/lib/security/domain-validator";
import {
  assertMutationCsrf,
  extractClientIp,
  requireAuthenticatedUser,
  requireTenantPermission,
} from "@/lib/security/server-auth";
import { generateSiteKey } from "@/lib/security/visitor-token";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSiteDtoSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    if (!workspaceId) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "workspaceId query parameter is required.",
        statusCode: 400,
      });
    }

    const user = await requireAuthenticatedUser();
    const supabase = await createSupabaseServerClient();

    // Verify active workspace membership (RLS also enforces this at DB level)
    const { data: wsMember } = await supabase
      .from("workspace_members")
      .select("role")
      .eq("workspace_id", workspaceId)
      .eq("user_id", user.userId)
      .eq("status", "ACTIVE")
      .maybeSingle();

    if (!wsMember) {
      throw new AppError({
        code: "FORBIDDEN",
        message: "Workspace membership not found.",
        statusCode: 403,
      });
    }

    const { data, error } = await supabase
      .from("sites")
      .select(
        "id, workspace_id, name, site_key, is_active, created_at, site_domains ( id, hostname, allow_subdomains )",
      )
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to load sites.",
        statusCode: 500,
      });
    }

    return NextResponse.json(createSuccessResponse(data ?? [], requestId));
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const body: unknown = await req.json().catch(() => null);
    const parsed = createSiteDtoSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid site configuration.",
        statusCode: 400,
      });
    }

    const ctx = await requireTenantPermission({
      workspaceId: parsed.data.workspaceId,
      permission: "site:create",
    });

    const admin = createSupabaseAdminClient();
    const siteKey = generateSiteKey("live");

    const { data: site, error } = await admin
      .from("sites")
      .insert({
        workspace_id: ctx.workspaceId,
        name: parsed.data.name,
        site_key: siteKey,
      })
      .select("id, workspace_id, name, site_key, created_at")
      .single();

    if (error || !site) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to create site.",
        statusCode: 500,
      });
    }

    await admin.from("site_members").insert({
      workspace_id: ctx.workspaceId,
      site_id: site.id,
      user_id: ctx.userId,
      role: ctx.workspaceRole,
      status: "ACTIVE",
    });

    if (parsed.data.hostname) {
      const normalized = normalizeHostname(parsed.data.hostname);
      if (!normalized) {
        throw new AppError({
          code: "VALIDATION_ERROR",
          message: "Invalid domain hostname.",
          statusCode: 400,
        });
      }
      await admin.from("site_domains").insert({
        workspace_id: ctx.workspaceId,
        site_id: site.id,
        hostname: normalized,
        allow_subdomains: false,
      });
    }

    await admin.from("widget_configs").insert({
      workspace_id: ctx.workspaceId,
      site_id: site.id,
    });

    await writeAuditLog({
      workspaceId: ctx.workspaceId,
      siteId: site.id as string,
      actorUserId: ctx.userId,
      action: "site.created",
      resourceType: "site",
      resourceId: site.id as string,
      ipAddress: extractClientIp(req),
    });

    return NextResponse.json(createSuccessResponse(site, requestId), { status: 201 });
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
