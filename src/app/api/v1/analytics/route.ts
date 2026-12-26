import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { requireTenantPermission } from "@/lib/security/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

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

    // Permit both site-wide analytics:read (OWNER/ADMIN/SUPERVISOR/VIEWER)
    // and self-scoped analytics:read_self (AGENT); database RPC enforces exact scope.
    let ctx;
    try {
      ctx = await requireTenantPermission({
        workspaceId,
        siteId,
        permission: "analytics:read",
      });
    } catch (err) {
      if (err instanceof AppError && err.statusCode === 403) {
        ctx = await requireTenantPermission({
          workspaceId,
          siteId,
          permission: "analytics:read_self",
        });
      } else {
        throw err;
      }
    }

    const resolvedSiteId = ctx.siteId ?? siteId;
    const supabase = await createSupabaseServerClient();
    const { data: rpcRows, error } = await supabase.rpc("get_site_analytics_summary", {
      p_workspace_id: ctx.workspaceId,
      p_site_id: resolvedSiteId,
    });

    if (error || !Array.isArray(rpcRows) || rpcRows.length === 0) {
      if (error?.code === "42501") {
        throw new AppError({
          code: "FORBIDDEN",
          message: "Active site membership is required to view analytics.",
          statusCode: 403,
        });
      }
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to query analytics.",
        statusCode: 500,
      });
    }

    const row = rpcRows[0] as {
      total_conversations: number | string;
      open_conversations: number | string;
      pending_conversations: number | string;
      resolved_conversations: number | string;
      avg_first_response_seconds: number | string;
      avg_csat: number | string | null;
      csat_count: number | string;
      scope: "SITE" | "SELF";
    };

    return NextResponse.json(
      createSuccessResponse(
        {
          totalConversations: Number(row.total_conversations ?? 0),
          openConversations: Number(row.open_conversations ?? 0),
          pendingConversations: Number(row.pending_conversations ?? 0),
          resolvedConversations: Number(row.resolved_conversations ?? 0),
          avgFirstResponseSeconds: Number(row.avg_first_response_seconds ?? 0),
          avgCsat:
            row.avg_csat !== null && row.avg_csat !== undefined ? Number(row.avg_csat) : null,
          csatCount: Number(row.csat_count ?? 0),
          scope: row.scope,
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
