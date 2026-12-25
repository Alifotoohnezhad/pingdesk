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
import { departmentUpsertDtoSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

const toggleDepartmentDtoSchema = z
  .object({
    workspaceId: z.string().uuid(),
    siteId: z.string().uuid(),
    departmentId: z.string().uuid(),
    isEnabled: z.boolean().optional(),
    name: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(240).optional(),
    emoji: z.string().trim().min(1).max(8).optional(),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .optional(),
    assignedAgentIds: z.array(z.string().uuid()).max(20).optional(),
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
    const { data, error } = await supabase
      .from("departments")
      .select(
        "id, slug, name, description, emoji, color, greeting_message, is_default, is_enabled, sort_order, department_members ( user_id )",
      )
      .eq("workspace_id", workspaceId)
      .eq("site_id", siteId)
      .order("sort_order", { ascending: true });

    if (error) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to load departments.",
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
    const parsed = departmentUpsertDtoSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid department payload.",
        statusCode: 400,
      });
    }

    const ctx = await requireTenantPermission({
      workspaceId: parsed.data.workspaceId,
      siteId: parsed.data.siteId,
      permission: "department:manage",
    });

    const supabase = await createSupabaseServerClient();
    const slug = `custom-${Date.now().toString(36)}`;

    const { data: dept, error } = await supabase
      .from("departments")
      .insert({
        workspace_id: ctx.workspaceId,
        site_id: ctx.siteId,
        slug,
        name: parsed.data.name,
        description: parsed.data.description,
        emoji: parsed.data.emoji,
        color: parsed.data.color,
        greeting_message: parsed.data.greetingMessage,
        is_default: false,
        is_enabled: parsed.data.isEnabled,
      })
      .select("id, slug, name, description, emoji, color, is_default, is_enabled")
      .single();

    if (error || !dept) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to create department.",
        statusCode: 500,
      });
    }

    if (parsed.data.assignedAgentIds && parsed.data.assignedAgentIds.length > 0) {
      await supabase.from("department_members").insert(
        parsed.data.assignedAgentIds.map((agentId) => ({
          workspace_id: ctx.workspaceId,
          site_id: ctx.siteId,
          department_id: dept.id,
          user_id: agentId,
        })),
      );
    }

    await writeAuditLog({
      workspaceId: ctx.workspaceId,
      ...(ctx.siteId ? { siteId: ctx.siteId } : {}),
      actorUserId: ctx.userId,
      action: "department.created",
      resourceType: "department",
      resourceId: dept.id as string,
      ipAddress: extractClientIp(req),
    });

    return NextResponse.json(createSuccessResponse(dept, requestId), { status: 201 });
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
    const parsed = toggleDepartmentDtoSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid department update payload.",
        statusCode: 400,
      });
    }

    const ctx = await requireTenantPermission({
      workspaceId: parsed.data.workspaceId,
      siteId: parsed.data.siteId,
      permission: "department:manage",
    });

    const supabase = await createSupabaseServerClient();
    const updatePatch: Record<string, unknown> = {};
    if (parsed.data.isEnabled !== undefined) updatePatch["is_enabled"] = parsed.data.isEnabled;
    if (parsed.data.name !== undefined) updatePatch["name"] = parsed.data.name;
    if (parsed.data.description !== undefined) updatePatch["description"] = parsed.data.description;
    if (parsed.data.emoji !== undefined) updatePatch["emoji"] = parsed.data.emoji;
    if (parsed.data.color !== undefined) updatePatch["color"] = parsed.data.color;

    const { data, error } = await supabase
      .from("departments")
      .update(updatePatch)
      .eq("id", parsed.data.departmentId)
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId)
      .select("id, name, is_default, is_enabled")
      .single();

    if (error || !data) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Department not found.",
        statusCode: 404,
      });
    }

    if (parsed.data.assignedAgentIds) {
      await supabase
        .from("department_members")
        .delete()
        .eq("department_id", parsed.data.departmentId)
        .eq("site_id", ctx.siteId);

      if (parsed.data.assignedAgentIds.length > 0) {
        await supabase.from("department_members").insert(
          parsed.data.assignedAgentIds.map((agentId) => ({
            workspace_id: ctx.workspaceId,
            site_id: ctx.siteId,
            department_id: parsed.data.departmentId,
            user_id: agentId,
          })),
        );
      }
    }

    return NextResponse.json(createSuccessResponse(data, requestId));
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
