import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { assertPermission, hasSitePermission, type Permission } from "@/config/permissions";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { assertMutationCsrf, requireTenantPermission } from "@/lib/security/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { updateConversationDtoSchema } from "@/lib/validation/schemas";
import type {
  UpdateConversationAtomicArgs,
  UpdateConversationAtomicResult,
} from "@/types/database";

export const runtime = "nodejs";

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  try {
    const { id } = await context.params;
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

    const supabase = await createSupabaseServerClient();
    const canReadAll = hasSitePermission(
      ctx.siteRole ?? ctx.workspaceRole,
      "conversation:read_all",
    );
    let query = supabase
      .from("conversations")
      .select(
        `
        *,
        visitor_identities ( id, display_name, email, first_seen_at, last_seen_at, metadata ),
        departments ( id, name, emoji, color ),
        conversation_events ( id, event_type, actor_user_id, payload, created_at )
      `,
      )
      .eq("id", id)
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId);

    if (!canReadAll) {
      query = query.eq("assigned_agent_id", ctx.userId);
    }

    const { data, error } = await query.maybeSingle();

    if (error || !data) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Conversation not found.",
        statusCode: 404,
      });
    }

    return NextResponse.json(createSuccessResponse(data, requestId));
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const { id } = await context.params;
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const siteId = req.nextUrl.searchParams.get("siteId");
    if (!workspaceId || !siteId) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "workspaceId and siteId are required.",
        statusCode: 400,
      });
    }

    const body: unknown = await req.json().catch(() => null);
    const parsed = updateConversationDtoSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid conversation update payload.",
        statusCode: 400,
      });
    }

    const requiredPermissions: Permission[] = [];
    if (parsed.data.assignedAgentId !== undefined) {
      requiredPermissions.push("conversation:assign");
    }
    if (parsed.data.priority !== undefined) {
      requiredPermissions.push("conversation:priority");
    }
    if (parsed.data.departmentId !== undefined) {
      requiredPermissions.push("conversation:transfer_department");
    }
    if (parsed.data.status !== undefined) {
      requiredPermissions.push("conversation:status");
      if (parsed.data.status === "ARCHIVED") {
        requiredPermissions.push("conversation:archive");
      }
    }
    if (parsed.data.tags !== undefined) {
      requiredPermissions.push("conversation:reply");
    }

    if (requiredPermissions.length === 0) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "At least one updatable conversation field is required.",
        statusCode: 400,
      });
    }

    const primaryPermission = requiredPermissions[0]!;
    const ctx = await requireTenantPermission({
      workspaceId,
      siteId,
      permission: primaryPermission,
    });

    const effectiveRole = ctx.siteRole ?? ctx.workspaceRole;
    for (const perm of requiredPermissions) {
      assertPermission(effectiveRole, perm);
    }

    const resolvedSiteId = ctx.siteId ?? siteId;
    const supabase = await createSupabaseServerClient();

    const rpcArgs: UpdateConversationAtomicArgs = {
      p_workspace_id: ctx.workspaceId,
      p_site_id: resolvedSiteId,
      p_conversation_id: id,
      p_expected_version: parsed.data.expectedVersion,
      p_actor_user_id: ctx.userId,
      p_new_status: parsed.data.status ?? null,
      p_new_agent_id: parsed.data.assignedAgentId ?? null,
      p_unassign: parsed.data.assignedAgentId === null,
      p_new_department_id: parsed.data.departmentId ?? null,
      p_clear_department: parsed.data.departmentId === null,
      p_new_priority: parsed.data.priority ?? null,
      p_new_tags: parsed.data.tags ?? null,
    };

    const { data: rpcRows, error: rpcErr } = await supabase.rpc(
      "update_conversation_atomic",
      rpcArgs,
    );

    if (rpcErr || !Array.isArray(rpcRows) || rpcRows.length === 0) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to update conversation atomically.",
        statusCode: 500,
      });
    }

    const row = rpcRows[0] as UpdateConversationAtomicResult;

    if (row.outcome === "FORBIDDEN") {
      throw new AppError({
        code: "FORBIDDEN",
        message: "You are not authorized to modify this conversation.",
        statusCode: 403,
      });
    }

    if (row.outcome === "NOT_FOUND") {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Conversation not found.",
        statusCode: 404,
      });
    }

    if (row.outcome === "INVALID_TRANSITION") {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message:
          "Requested status transition is not permitted from the current conversation state.",
        statusCode: 422,
        details: {
          version: row.current_version,
          status: row.status,
        },
      });
    }

    if (row.outcome === "INVALID_TARGET") {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Target agent or department does not belong to this site.",
        statusCode: 400,
      });
    }

    if (row.outcome === "CONFLICT") {
      return NextResponse.json(
        {
          success: false,
          data: null,
          meta: null,
          error: {
            code: "CONFLICT",
            message: "Conversation was modified by another teammate. Syncing latest state.",
            requestId,
            details: {
              version: row.current_version,
              status: row.status,
              assignedAgentId: row.assigned_agent_id,
              departmentId: row.department_id,
              priority: row.priority,
              tags: row.tags,
            },
          },
        },
        { status: 409 },
      );
    }

    if (row.outcome !== "UPDATED") {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Unexpected atomic update outcome.",
        statusCode: 500,
      });
    }

    return NextResponse.json(
      createSuccessResponse(
        {
          version: row.current_version,
          status: row.status,
          assignedAgentId: row.assigned_agent_id,
          departmentId: row.department_id,
          priority: row.priority,
          tags: row.tags,
        },
        requestId,
      ),
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
