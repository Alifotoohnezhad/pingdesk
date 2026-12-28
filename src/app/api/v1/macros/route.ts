import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { hasSitePermission } from "@/config/permissions";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { writeAuditLog } from "@/lib/security/audit-log";
import {
  assertMutationCsrf,
  extractClientIp,
  requireTenantPermission,
} from "@/lib/security/server-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MACRO_SHORTCUT_REGEX = /^\/[a-z0-9_-]{2,32}$/;

const normalizeShortcut = (raw: string): string => {
  const cleaned = raw.trim().toLowerCase();
  return cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
};

const createMacroSchema = z
  .object({
    workspaceId: z.string().uuid(),
    siteId: z.string().uuid(),
    shortcut: z
      .string()
      .transform(normalizeShortcut)
      .refine((v) => MACRO_SHORTCUT_REGEX.test(v), {
        message: "Shortcut must match /[a-z0-9_-]{2,32}",
      }),
    title: z.string().trim().min(2).max(80),
    category: z.string().trim().min(2).max(40).default("general"),
    body: z.string().trim().min(1).max(4000),
    isShared: z.boolean().default(false),
  })
  .strict();

const updateMacroSchema = z
  .object({
    workspaceId: z.string().uuid(),
    siteId: z.string().uuid(),
    macroId: z.string().uuid(),
    shortcut: z
      .string()
      .transform(normalizeShortcut)
      .refine((v) => MACRO_SHORTCUT_REGEX.test(v), {
        message: "Shortcut must match /[a-z0-9_-]{2,32}",
      })
      .optional(),
    title: z.string().trim().min(2).max(80).optional(),
    category: z.string().trim().min(2).max(40).optional(),
    body: z.string().trim().min(1).max(4000).optional(),
    isShared: z.boolean().optional(),
  })
  .strict();

const deleteMacroSchema = z
  .object({
    workspaceId: z.string().uuid(),
    siteId: z.string().uuid(),
    macroId: z.string().uuid(),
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

    const ctx = await requireTenantPermission({
      workspaceId,
      siteId,
      permission: "conversation:read_assigned",
    });

    const resolvedSiteId = ctx.siteId ?? siteId;
    const effectiveRole = ctx.siteRole ?? ctx.workspaceRole;
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase
      .from("macros")
      .select(
        "id, shortcut, title, category, body, is_shared, owner_user_id, created_at, updated_at",
      )
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", resolvedSiteId)
      .order("updated_at", { ascending: false });

    if (error) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to load macros.",
        statusCode: 500,
      });
    }

    const canManageShared = hasSitePermission(effectiveRole, "macro:manage_shared");
    const canManagePersonal = hasSitePermission(effectiveRole, "macro:manage_personal");

    const items = (data ?? []).map((row) => ({
      id: String(row.id),
      shortcut: String(row.shortcut),
      title: String(row.title),
      category: String(row.category ?? "general"),
      body: String(row.body),
      isShared: Boolean(row.is_shared),
      ownerUserId: row.owner_user_id ? String(row.owner_user_id) : null,
      isOwnedByMe: row.owner_user_id === ctx.userId,
      canEdit: row.is_shared
        ? canManageShared
        : canManageShared || (canManagePersonal && row.owner_user_id === ctx.userId),
      updatedAt: String(row.updated_at),
    }));

    return NextResponse.json(
      createSuccessResponse(
        {
          currentUserId: ctx.userId,
          currentRole: effectiveRole,
          canManagePersonal,
          canManageShared,
          macros: items,
        },
        requestId,
      ),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const rawBody: unknown = await req.json().catch(() => null);
    const parsed = createMacroSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid canned response payload.",
        statusCode: 400,
      });
    }

    const requiredPermission = parsed.data.isShared
      ? "macro:manage_shared"
      : "macro:manage_personal";

    const ctx = await requireTenantPermission({
      workspaceId: parsed.data.workspaceId,
      siteId: parsed.data.siteId,
      permission: requiredPermission,
    });

    const resolvedSiteId = ctx.siteId ?? parsed.data.siteId;
    const admin = createSupabaseAdminClient();

    // Prevent duplicate shortcut inside the same scope (shared or same owner personal)
    const dupQuery = admin
      .from("macros")
      .select("id")
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", resolvedSiteId)
      .eq("shortcut", parsed.data.shortcut);

    const { data: existingDup } = parsed.data.isShared
      ? await dupQuery.eq("is_shared", true).maybeSingle()
      : await dupQuery.eq("is_shared", false).eq("owner_user_id", ctx.userId).maybeSingle();

    if (existingDup) {
      throw new AppError({
        code: "CONFLICT",
        message: "A canned response with this shortcut already exists.",
        statusCode: 409,
      });
    }

    const { data, error } = await admin
      .from("macros")
      .insert({
        workspace_id: ctx.workspaceId,
        site_id: resolvedSiteId,
        owner_user_id: ctx.userId,
        is_shared: parsed.data.isShared,
        shortcut: parsed.data.shortcut,
        title: parsed.data.title,
        category: parsed.data.category,
        body: parsed.data.body,
      })
      .select("id, shortcut, title, category, body, is_shared, owner_user_id, updated_at")
      .single();

    if (error || !data) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to create canned response.",
        statusCode: 500,
      });
    }

    await writeAuditLog({
      workspaceId: ctx.workspaceId,
      siteId: resolvedSiteId,
      actorUserId: ctx.userId,
      action: "macro.created",
      resourceType: "macro",
      resourceId: String(data.id),
      metadata: {
        shortcut: data.shortcut,
        isShared: Boolean(data.is_shared),
        category: data.category,
      },
      ipAddress: extractClientIp(req),
    });

    return NextResponse.json(
      createSuccessResponse(
        {
          id: String(data.id),
          shortcut: String(data.shortcut),
          title: String(data.title),
          category: String(data.category),
          body: String(data.body),
          isShared: Boolean(data.is_shared),
          ownerUserId: data.owner_user_id ? String(data.owner_user_id) : null,
          isOwnedByMe: true,
          canEdit: true,
          updatedAt: String(data.updated_at),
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

export async function PATCH(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const rawBody: unknown = await req.json().catch(() => null);
    const parsed = updateMacroSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid canned response update payload.",
        statusCode: 400,
      });
    }

    const ctx = await requireTenantPermission({
      workspaceId: parsed.data.workspaceId,
      siteId: parsed.data.siteId,
      permission: "macro:manage_personal",
    });

    const resolvedSiteId = ctx.siteId ?? parsed.data.siteId;
    const effectiveRole = ctx.siteRole ?? ctx.workspaceRole;
    const canManageShared = hasSitePermission(effectiveRole, "macro:manage_shared");
    const admin = createSupabaseAdminClient();

    const { data: existing, error: fetchErr } = await admin
      .from("macros")
      .select("id, is_shared, owner_user_id, shortcut")
      .eq("id", parsed.data.macroId)
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", resolvedSiteId)
      .maybeSingle();

    if (fetchErr || !existing) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Canned response not found.",
        statusCode: 404,
      });
    }

    const targetWillBeShared =
      parsed.data.isShared !== undefined ? parsed.data.isShared : Boolean(existing.is_shared);

    if ((existing.is_shared || targetWillBeShared) && !canManageShared) {
      throw new AppError({
        code: "FORBIDDEN",
        message: "Insufficient permission to edit or publish shared canned responses.",
        statusCode: 403,
      });
    }

    if (!existing.is_shared && existing.owner_user_id !== ctx.userId && !canManageShared) {
      throw new AppError({
        code: "FORBIDDEN",
        message: "You can only edit your own personal canned responses.",
        statusCode: 403,
      });
    }

    const updateFields: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (parsed.data.shortcut !== undefined) updateFields.shortcut = parsed.data.shortcut;
    if (parsed.data.title !== undefined) updateFields.title = parsed.data.title;
    if (parsed.data.category !== undefined) updateFields.category = parsed.data.category;
    if (parsed.data.body !== undefined) updateFields.body = parsed.data.body;
    if (parsed.data.isShared !== undefined) updateFields.is_shared = parsed.data.isShared;

    const { data, error } = await admin
      .from("macros")
      .update(updateFields)
      .eq("id", parsed.data.macroId)
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", resolvedSiteId)
      .select("id, shortcut, title, category, body, is_shared, owner_user_id, updated_at")
      .single();

    if (error || !data) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to update canned response.",
        statusCode: 500,
      });
    }

    await writeAuditLog({
      workspaceId: ctx.workspaceId,
      siteId: resolvedSiteId,
      actorUserId: ctx.userId,
      action: "macro.updated",
      resourceType: "macro",
      resourceId: String(data.id),
      metadata: {
        shortcut: data.shortcut,
        isShared: Boolean(data.is_shared),
      },
      ipAddress: extractClientIp(req),
    });

    return NextResponse.json(
      createSuccessResponse(
        {
          id: String(data.id),
          shortcut: String(data.shortcut),
          title: String(data.title),
          category: String(data.category),
          body: String(data.body),
          isShared: Boolean(data.is_shared),
          ownerUserId: data.owner_user_id ? String(data.owner_user_id) : null,
          isOwnedByMe: data.owner_user_id === ctx.userId,
          canEdit: true,
          updatedAt: String(data.updated_at),
        },
        requestId,
      ),
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}

export async function DELETE(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const rawBody: unknown = await req.json().catch(() => null);
    const parsed = deleteMacroSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid canned response delete payload.",
        statusCode: 400,
      });
    }

    const ctx = await requireTenantPermission({
      workspaceId: parsed.data.workspaceId,
      siteId: parsed.data.siteId,
      permission: "macro:manage_personal",
    });

    const resolvedSiteId = ctx.siteId ?? parsed.data.siteId;
    const effectiveRole = ctx.siteRole ?? ctx.workspaceRole;
    const canManageShared = hasSitePermission(effectiveRole, "macro:manage_shared");
    const admin = createSupabaseAdminClient();

    const { data: existing, error: fetchErr } = await admin
      .from("macros")
      .select("id, is_shared, owner_user_id, shortcut")
      .eq("id", parsed.data.macroId)
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", resolvedSiteId)
      .maybeSingle();

    if (fetchErr || !existing) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Canned response not found.",
        statusCode: 404,
      });
    }

    if (existing.is_shared && !canManageShared) {
      throw new AppError({
        code: "FORBIDDEN",
        message: "Only supervisors, admins, and owners can delete shared canned responses.",
        statusCode: 403,
      });
    }

    if (!existing.is_shared && existing.owner_user_id !== ctx.userId && !canManageShared) {
      throw new AppError({
        code: "FORBIDDEN",
        message: "You can only delete your own personal canned responses.",
        statusCode: 403,
      });
    }

    const { error } = await admin
      .from("macros")
      .delete()
      .eq("id", parsed.data.macroId)
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", resolvedSiteId);

    if (error) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to delete canned response.",
        statusCode: 500,
      });
    }

    await writeAuditLog({
      workspaceId: ctx.workspaceId,
      siteId: resolvedSiteId,
      actorUserId: ctx.userId,
      action: "macro.deleted",
      resourceType: "macro",
      resourceId: parsed.data.macroId,
      metadata: {
        shortcut: existing.shortcut,
        isShared: Boolean(existing.is_shared),
      },
      ipAddress: extractClientIp(req),
    });

    return NextResponse.json(createSuccessResponse({ deletedId: parsed.data.macroId }, requestId));
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
