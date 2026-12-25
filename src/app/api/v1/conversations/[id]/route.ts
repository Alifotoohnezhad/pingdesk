import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { assertMutationCsrf, requireTenantPermission } from "@/lib/security/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { updateConversationDtoSchema } from "@/lib/validation/schemas";
import { isAllowedStatusTransition, type ConversationStatus } from "@/types/domain";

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
    const { data, error } = await supabase
      .from("conversations")
      .select(
        `
        *,
        visitor_identities ( id, display_name, email, locale, metadata, created_at ),
        departments ( id, name, emoji, color ),
        conversation_events ( id, event_type, actor_user_id, payload, created_at )
      `,
      )
      .eq("id", id)
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId)
      .maybeSingle();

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

    const requiredPerm =
      parsed.data.assignedAgentId !== undefined
        ? "conversation:assign"
        : parsed.data.priority !== undefined
          ? "conversation:priority"
          : "conversation:status";

    const ctx = await requireTenantPermission({
      workspaceId,
      siteId,
      permission: requiredPerm,
    });

    const supabase = await createSupabaseServerClient();

    if (parsed.data.status !== undefined) {
      const { data: current } = await supabase
        .from("conversations")
        .select("status")
        .eq("id", id)
        .eq("workspace_id", ctx.workspaceId)
        .eq("site_id", ctx.siteId)
        .maybeSingle();

      if (!current) {
        throw new AppError({
          code: "NOT_FOUND",
          message: "Conversation not found.",
          statusCode: 404,
        });
      }

      const role = ctx.siteRole ?? ctx.workspaceRole;
      if (
        !isAllowedStatusTransition(current.status as ConversationStatus, parsed.data.status, role)
      ) {
        throw new AppError({
          code: "FORBIDDEN",
          message: "Status transition is not permitted for your role.",
          statusCode: 403,
        });
      }
    }

    const { data: rpcRows, error: rpcErr } = await supabase.rpc("update_conversation_atomic", {
      p_conversation_id: id,
      p_site_id: ctx.siteId,
      p_actor_user_id: ctx.userId,
      p_expected_version: parsed.data.expectedVersion,
      p_status: parsed.data.status ?? null,
      p_priority: parsed.data.priority ?? null,
      p_assigned_agent_id:
        parsed.data.assignedAgentId === undefined ? null : parsed.data.assignedAgentId,
      p_clear_assignee: parsed.data.assignedAgentId === null,
      p_department_id: parsed.data.departmentId === undefined ? null : parsed.data.departmentId,
    });

    if (rpcErr || !Array.isArray(rpcRows) || rpcRows.length === 0) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to update conversation atomically.",
        statusCode: 500,
      });
    }

    const row = rpcRows[0] as {
      outcome: string;
      new_version: number | null;
      latest_status: string | null;
      latest_assigned_agent_id: string | null;
    };

    if (row.outcome === "NOT_FOUND") {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Conversation not found.",
        statusCode: 404,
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
              version: row.new_version,
              status: row.latest_status,
              assignedAgentId: row.latest_assigned_agent_id,
            },
          },
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      createSuccessResponse(
        {
          version: row.new_version,
          status: row.latest_status,
          assignedAgentId: row.latest_assigned_agent_id,
        },
        requestId,
      ),
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
