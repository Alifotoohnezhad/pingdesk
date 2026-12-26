import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { assertMutationCsrf, requireTenantPermission } from "@/lib/security/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { widgetConfigDtoSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

const saveDraftSchema = z
  .object({
    workspaceId: z.string().uuid(),
    siteId: z.string().uuid(),
    config: widgetConfigDtoSchema,
  })
  .strict();

const publishOrRollbackSchema = z
  .object({
    workspaceId: z.string().uuid(),
    siteId: z.string().uuid(),
    action: z.enum(["publish", "rollback"]),
    versionNumber: z.number().int().min(1).optional(),
  })
  .strict();

export async function GET(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const siteId = req.nextUrl.searchParams.get("siteId");
    if (!workspaceId || !siteId) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "workspaceId and siteId are required.",
        statusCode: 400,
      });
    }

    await requireTenantPermission({
      workspaceId,
      siteId,
      permission: "conversation:read_assigned",
    });

    const supabase = await createSupabaseServerClient();
    const { data: config, error: cfgErr } = await supabase
      .from("widget_configs")
      .select("id, draft_config, published_config, published_version, updated_at")
      .eq("workspace_id", workspaceId)
      .eq("site_id", siteId)
      .maybeSingle();

    if (cfgErr) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to load widget configuration.",
        statusCode: 500,
      });
    }

    const { data: versions, error: verErr } = await supabase
      .from("widget_config_versions")
      .select("id, version_number, config_snapshot, published_at")
      .eq("workspace_id", workspaceId)
      .eq("site_id", siteId)
      .order("version_number", { ascending: false })
      .limit(15);

    if (verErr) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to load widget versions.",
        statusCode: 500,
      });
    }

    return NextResponse.json(
      createSuccessResponse({ config, versions: versions ?? [] }, requestId),
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}

export async function PUT(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const body: unknown = await req.json().catch(() => null);
    const parsed = saveDraftSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid widget draft configuration.",
        statusCode: 400,
      });
    }

    const ctx = await requireTenantPermission({
      workspaceId: parsed.data.workspaceId,
      siteId: parsed.data.siteId,
      permission: "studio:publish",
    });

    const resolvedSiteId = ctx.siteId ?? parsed.data.siteId;
    const supabase = await createSupabaseServerClient();
    const { data: rpcRows, error } = await supabase.rpc("save_widget_draft_atomic", {
      p_workspace_id: ctx.workspaceId,
      p_site_id: resolvedSiteId,
      p_draft_config: parsed.data.config,
    });

    if (error || !Array.isArray(rpcRows) || rpcRows.length === 0) {
      if (error?.code === "42501") {
        throw new AppError({
          code: "FORBIDDEN",
          message: "You do not have permission to save widget drafts.",
          statusCode: 403,
        });
      }
      if (error?.code === "P0002") {
        throw new AppError({
          code: "NOT_FOUND",
          message: "Site not found.",
          statusCode: 404,
        });
      }
      if (error?.code === "22023") {
        throw new AppError({
          code: "VALIDATION_ERROR",
          message: "Invalid widget draft configuration.",
          statusCode: 400,
        });
      }
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Unable to save widget draft.",
        statusCode: 500,
      });
    }

    return NextResponse.json(createSuccessResponse(rpcRows[0], requestId));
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
    const parsed = publishOrRollbackSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid publish/rollback payload.",
        statusCode: 400,
      });
    }

    const ctx = await requireTenantPermission({
      workspaceId: parsed.data.workspaceId,
      siteId: parsed.data.siteId,
      permission: "studio:publish",
    });

    if (parsed.data.action === "rollback" && !parsed.data.versionNumber) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "versionNumber is required for rollback.",
        statusCode: 400,
      });
    }

    const resolvedSiteId = ctx.siteId ?? parsed.data.siteId;
    const supabase = await createSupabaseServerClient();
    const { data: rpcRows, error: rpcErr } = await supabase.rpc("publish_widget_config_atomic", {
      p_workspace_id: ctx.workspaceId,
      p_site_id: resolvedSiteId,
      p_action: parsed.data.action,
      p_version_number: parsed.data.versionNumber ?? null,
    });

    if (rpcErr || !Array.isArray(rpcRows) || rpcRows.length === 0) {
      if (rpcErr?.code === "42501") {
        throw new AppError({
          code: "FORBIDDEN",
          message: "You do not have permission to publish widget configuration.",
          statusCode: 403,
        });
      }
      if (rpcErr?.code === "P0002") {
        throw new AppError({
          code: "NOT_FOUND",
          message: "Widget configuration or requested version was not found.",
          statusCode: 404,
        });
      }
      if (rpcErr?.code === "22023") {
        throw new AppError({
          code: "VALIDATION_ERROR",
          message: "Invalid widget publish configuration.",
          statusCode: 400,
        });
      }
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to publish widget configuration.",
        statusCode: 500,
      });
    }

    return NextResponse.json(createSuccessResponse(rpcRows[0], requestId));
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
