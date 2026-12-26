import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { hasSitePermission } from "@/config/permissions";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { requireTenantPermission } from "@/lib/security/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CONVERSATION_PRIORITIES, CONVERSATION_STATUSES } from "@/types/domain";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    const sp = req.nextUrl.searchParams;
    const workspaceId = sp.get("workspaceId");
    const siteId = sp.get("siteId");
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

    const status = sp.get("status");
    const priority = sp.get("priority");
    const departmentId = sp.get("departmentId");
    const assigned = sp.get("assigned");
    const q = sp.get("q")?.trim();
    const cursor = sp.get("cursor");
    const limit = Math.min(Math.max(Number(sp.get("limit") ?? 30), 1), 50);

    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("conversations")
      .select(
        `
        id, workspace_id, site_id, department_id, visitor_identity_id,
        assigned_agent_id, status, priority, subject, tags, version,
        first_response_at, resolved_at, last_message_at, last_message_preview,
        created_at, updated_at,
        visitor_identities ( id, display_name, email, first_seen_at, last_seen_at, metadata ),
        departments ( id, name, emoji, color )
      `,
      )
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId)
      .order("last_message_at", { ascending: false })
      .limit(limit + 1);

    if (status && (CONVERSATION_STATUSES as readonly string[]).includes(status)) {
      query = query.eq("status", status);
    }
    if (priority && (CONVERSATION_PRIORITIES as readonly string[]).includes(priority)) {
      query = query.eq("priority", priority);
    }
    if (departmentId) {
      query = query.eq("department_id", departmentId);
    }
    const canReadAll = hasSitePermission(
      ctx.siteRole ?? ctx.workspaceRole,
      "conversation:read_all",
    );
    if (!canReadAll) {
      // AGENT and VIEWER are strictly scoped to conversations assigned to them
      query = query.eq("assigned_agent_id", ctx.userId);
    } else if (assigned === "me") {
      query = query.eq("assigned_agent_id", ctx.userId);
    } else if (assigned === "unassigned") {
      query = query.is("assigned_agent_id", null);
    } else if (assigned && assigned.length === 36) {
      query = query.eq("assigned_agent_id", assigned);
    }
    if (cursor) {
      query = query.lt("last_message_at", cursor);
    }
    if (q && q.length > 0 && q.length <= 100) {
      const escaped = q.replace(/[%_\\]/g, "\\$&");
      query = query.or(`subject.ilike.%${escaped}%,last_message_preview.ilike.%${escaped}%`);
    }

    const { data, error } = await query;
    if (error) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to load inbox conversations.",
        statusCode: 500,
      });
    }

    const rows = data ?? [];
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const lastItem = items[items.length - 1];
    const nextCursor = hasMore && lastItem ? (lastItem.last_message_at as string | null) : null;

    return NextResponse.json(createSuccessResponse(items, requestId, { nextCursor, hasMore }));
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
