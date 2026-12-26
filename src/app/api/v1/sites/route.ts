import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { normalizeHostname } from "@/lib/security/domain-validator";
import {
  assertMutationCsrf,
  requireAuthenticatedUser,
  requireTenantPermission,
} from "@/lib/security/server-auth";
import { generateSiteKey } from "@/lib/security/visitor-token";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSiteDtoSchema } from "@/lib/validation/schemas";
import { DEFAULT_WIDGET_CONFIG } from "@/types/database";

export const runtime = "nodejs";

const patchSiteSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("status"),
      workspaceId: z.string().uuid(),
      siteId: z.string().uuid(),
      status: z.enum(["ACTIVE", "PAUSED", "ARCHIVED"]),
    })
    .strict(),
  z
    .object({
      action: z.literal("add_domain"),
      workspaceId: z.string().uuid(),
      siteId: z.string().uuid(),
      hostname: z.string().trim().min(3).max(253),
      allowSubdomains: z.boolean().default(false),
    })
    .strict(),
  z
    .object({
      action: z.literal("remove_domain"),
      workspaceId: z.string().uuid(),
      siteId: z.string().uuid(),
      hostname: z.string().trim().min(3).max(253),
    })
    .strict(),
]);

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
        "id, workspace_id, name, site_key, status, created_at, site_domains ( id, hostname, allow_subdomains )",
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

    return NextResponse.json(createSuccessResponse(data ?? [], requestId), {
      headers: { "Cache-Control": "no-store" },
    });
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

    const normalizedHostname = parsed.data.hostname
      ? normalizeHostname(parsed.data.hostname)
      : null;
    if (parsed.data.hostname && !normalizedHostname) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid domain hostname.",
        statusCode: 400,
      });
    }

    // M-1: Single atomic PostgreSQL transaction creates site, membership, domains,
    // default departments, widget_configs, widget_config_versions (v1), and audit logs.
    const admin = createSupabaseAdminClient();
    const siteKey = generateSiteKey("live");

    const { data: rows, error } = await admin.rpc("create_site_atomic", {
      p_workspace_id: ctx.workspaceId,
      p_actor_user_id: ctx.userId,
      p_actor_role: ctx.workspaceRole,
      p_name: parsed.data.name,
      p_site_key: siteKey,
      p_hostname: normalizedHostname,
      p_default_widget_config: DEFAULT_WIDGET_CONFIG,
    });

    if (error || !Array.isArray(rows) || rows.length === 0) {
      if (error?.code === "42501") {
        throw new AppError({
          code: "FORBIDDEN",
          message: "Not authorized to create sites in this workspace.",
          statusCode: 403,
        });
      }
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to create site atomically.",
        statusCode: 500,
      });
    }

    return NextResponse.json(createSuccessResponse(rows[0], requestId), { status: 201 });
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}

export async function PATCH(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const body: unknown = await req.json().catch(() => null);
    const parsed = patchSiteSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid site update payload.",
        statusCode: 400,
      });
    }

    const ctx = await requireTenantPermission({
      workspaceId: parsed.data.workspaceId,
      permission: "site:archive",
    });

    const supabase = await createSupabaseServerClient();

    if (parsed.data.action === "status") {
      const { data: rows, error } = await supabase.rpc("update_site_status_atomic", {
        p_workspace_id: ctx.workspaceId,
        p_site_id: parsed.data.siteId,
        p_status: parsed.data.status,
      });

      if (error || !Array.isArray(rows) || rows.length === 0) {
        if (error?.code === "42501") {
          throw new AppError({
            code: "FORBIDDEN",
            message: "Only workspace OWNER or ADMIN may change site status.",
            statusCode: 403,
          });
        }
        if (error?.code === "P0002") {
          throw new AppError({ code: "NOT_FOUND", message: "Site not found.", statusCode: 404 });
        }
        throw new AppError({
          code: "INTERNAL_ERROR",
          message: "Failed to update site status.",
          statusCode: 500,
        });
      }

      return NextResponse.json(createSuccessResponse(rows[0], requestId));
    }

    const normalizedHost = normalizeHostname(parsed.data.hostname);
    if (!normalizedHost) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid domain hostname.",
        statusCode: 400,
      });
    }

    const { data: domRows, error: domErr } = await supabase.rpc("manage_site_domain_atomic", {
      p_workspace_id: ctx.workspaceId,
      p_site_id: parsed.data.siteId,
      p_action: parsed.data.action === "add_domain" ? "add" : "remove",
      p_hostname: normalizedHost,
      p_allow_subdomains: parsed.data.action === "add_domain" ? parsed.data.allowSubdomains : false,
    });

    if (domErr || !Array.isArray(domRows) || domRows.length === 0) {
      if (domErr?.code === "42501") {
        throw new AppError({
          code: "FORBIDDEN",
          message: "Not authorized to manage domains for this site.",
          statusCode: 403,
        });
      }
      if (domErr?.code === "P0002") {
        throw new AppError({
          code: "NOT_FOUND",
          message: "Site or domain not found.",
          statusCode: 404,
        });
      }
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to update site domains.",
        statusCode: 500,
      });
    }

    return NextResponse.json(createSuccessResponse(domRows[0], requestId));
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
