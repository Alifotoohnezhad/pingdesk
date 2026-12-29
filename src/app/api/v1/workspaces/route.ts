import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { logEvent } from "@/lib/logging/logger";
import { normalizeHostname } from "@/lib/security/domain-validator";
import { assertMutationCsrf, requireAuthenticatedUser } from "@/lib/security/server-auth";
import { generateSiteKey } from "@/lib/security/visitor-token";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createWorkspaceDtoSchema } from "@/lib/validation/schemas";
import { DEFAULT_WIDGET_CONFIG } from "@/types/database";

export const runtime = "nodejs";

export async function GET() {
  const requestId = crypto.randomUUID();
  try {
    const user = await requireAuthenticatedUser();
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase
      .from("workspace_members")
      .select(
        "role, status, workspaces ( id, name, slug, status, created_at, sites ( id, name, site_key, status, created_at ) )",
      )
      .eq("user_id", user.userId)
      .eq("status", "ACTIVE");

    if (error) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to load workspaces.",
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
    const user = await requireAuthenticatedUser();
    const body: unknown = await req.json().catch(() => null);
    const parsed = createWorkspaceDtoSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid workspace details.",
        statusCode: 400,
      });
    }

    const normalizedHost = parsed.data.initialDomain
      ? normalizeHostname(parsed.data.initialDomain)
      : null;
    if (parsed.data.initialDomain && !normalizedHost) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid initial domain hostname.",
        statusCode: 400,
      });
    }

    // M-1: Single atomic PostgreSQL transaction creates workspace, ownership, subscription,
    // initial site, site membership, optional domain, starter departments, widget_configs,
    // immutable widget_config_versions (v1), and audit logs.
    const admin = createSupabaseAdminClient();
    const siteKey = generateSiteKey("live");

    const { data: rows, error } = await admin.rpc("create_workspace_atomic", {
      p_owner_user_id: user.userId,
      p_name: parsed.data.name,
      p_slug: parsed.data.slug,
      p_initial_site_name: parsed.data.initialSiteName ?? `${parsed.data.name} Main Site`,
      p_initial_site_key: siteKey,
      p_initial_domain: normalizedHost,
      p_default_widget_config: DEFAULT_WIDGET_CONFIG,
      p_enabled_dept_keys: parsed.data.enabledDeptKeys ?? [
        "sales",
        "technical",
        "billing",
        "general",
      ],
    });

    if (error || !Array.isArray(rows) || rows.length === 0) {
      if (error?.code === "23505") {
        throw new AppError({
          code: "CONFLICT",
          message: "Workspace slug is already in use.",
          statusCode: 409,
        });
      }
      logEvent("error", "workspaces.create_atomic_failed", {
        requestId,
        pgCode: error?.code ?? null,
        hasRows: Array.isArray(rows) ? rows.length : 0,
      });
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to initialize workspace atomically.",
        statusCode: 500,
      });
    }

    const row = rows[0] as {
      workspace_id: string;
      workspace_name: string;
      workspace_slug: string;
      site_id: string;
      site_name: string;
      site_key: string;
      site_status: string;
    };

    return NextResponse.json(
      createSuccessResponse(
        {
          workspace: {
            id: row.workspace_id,
            name: row.workspace_name,
            slug: row.workspace_slug,
          },
          site: {
            id: row.site_id,
            name: row.site_name,
            site_key: row.site_key,
            status: row.site_status,
          },
        },
        requestId,
      ),
      { status: 201 },
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
