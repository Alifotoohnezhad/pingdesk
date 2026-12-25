import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { writeAuditLog } from "@/lib/security/audit-log";
import {
  assertMutationCsrf,
  extractClientIp,
  requireTenantPermission,
} from "@/lib/security/server-auth";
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
    const { data: config } = await supabase
      .from("widget_configs")
      .select("draft_config, published_config, published_version, updated_at")
      .eq("workspace_id", workspaceId)
      .eq("site_id", siteId)
      .maybeSingle();

    const { data: versions } = await supabase
      .from("widget_config_versions")
      .select("id, version_number, config_snapshot, created_at")
      .eq("workspace_id", workspaceId)
      .eq("site_id", siteId)
      .order("version_number", { ascending: false })
      .limit(15);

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

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("widget_configs")
      .upsert(
        {
          workspace_id: ctx.workspaceId,
          site_id: ctx.siteId,
          draft_config: parsed.data.config,
          updated_by: ctx.userId,
        },
        { onConflict: "site_id" },
      )
      .select("draft_config, published_version, updated_at")
      .single();

    if (error) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Unable to save widget draft.",
        statusCode: 500,
      });
    }

    return NextResponse.json(createSuccessResponse(data, requestId));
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

    const supabase = await createSupabaseServerClient();
    const { data: current } = await supabase
      .from("widget_configs")
      .select("draft_config, published_version")
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId)
      .single();

    if (!current) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Widget configuration not found.",
        statusCode: 404,
      });
    }

    let snapshotToPublish = current.draft_config;
    if (parsed.data.action === "rollback") {
      if (!parsed.data.versionNumber) {
        throw new AppError({
          code: "VALIDATION_ERROR",
          message: "versionNumber is required for rollback.",
          statusCode: 400,
        });
      }
      const { data: targetVersion } = await supabase
        .from("widget_config_versions")
        .select("config_snapshot")
        .eq("workspace_id", ctx.workspaceId)
        .eq("site_id", ctx.siteId)
        .eq("version_number", parsed.data.versionNumber)
        .maybeSingle();

      if (!targetVersion) {
        throw new AppError({
          code: "NOT_FOUND",
          message: "Requested widget version was not found.",
          statusCode: 404,
        });
      }
      snapshotToPublish = targetVersion.config_snapshot;
    }

    const nextVersion = ((current.published_version as number) ?? 0) + 1;

    await supabase.from("widget_config_versions").insert({
      workspace_id: ctx.workspaceId,
      site_id: ctx.siteId,
      version_number: nextVersion,
      config_snapshot: snapshotToPublish,
      published_by: ctx.userId,
    });

    const { data: updated, error: updateErr } = await supabase
      .from("widget_configs")
      .update({
        draft_config: snapshotToPublish,
        published_config: snapshotToPublish,
        published_version: nextVersion,
        updated_by: ctx.userId,
      })
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId)
      .select("draft_config, published_config, published_version, updated_at")
      .single();

    if (updateErr) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to publish widget configuration.",
        statusCode: 500,
      });
    }

    await writeAuditLog({
      workspaceId: ctx.workspaceId,
      ...(ctx.siteId ? { siteId: ctx.siteId } : {}),
      actorUserId: ctx.userId,
      action: parsed.data.action === "rollback" ? "widget.rolled_back" : "widget.published",
      resourceType: "widget_config",
      metadata: { version: nextVersion },
      ipAddress: extractClientIp(req),
    });

    return NextResponse.json(createSuccessResponse(updated, requestId));
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
