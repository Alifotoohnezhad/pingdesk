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

    const ctx = await requireTenantPermission({
      workspaceId,
      siteId,
      permission: "analytics:read",
    });

    const supabase = await createSupabaseServerClient();
    const { data: conversations, error } = await supabase
      .from("conversations")
      .select("id, status, priority, department_id, created_at, first_response_at, resolved_at")
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId)
      .limit(1000);

    if (error) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to query analytics.",
        statusCode: 500,
      });
    }

    const rows = conversations ?? [];
    const total = rows.length;
    const open = rows.filter((r) => r.status === "OPEN").length;
    const pending = rows.filter((r) => r.status === "PENDING").length;
    const resolved = rows.filter((r) => r.status === "RESOLVED").length;

    const frtSecondsList: number[] = [];
    for (const r of rows) {
      if (r.first_response_at && r.created_at) {
        const diff =
          (new Date(r.first_response_at as string).getTime() -
            new Date(r.created_at as string).getTime()) /
          1000;
        if (diff >= 0) frtSecondsList.push(diff);
      }
    }

    const avgFirstResponseSeconds =
      frtSecondsList.length > 0
        ? Math.round(frtSecondsList.reduce((acc, v) => acc + v, 0) / frtSecondsList.length)
        : 0;

    const { data: csatRows } = await supabase
      .from("csat_responses")
      .select("rating")
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId)
      .limit(500);

    const ratings = (csatRows ?? []).map((r) => Number(r.rating));
    const avgCsat =
      ratings.length > 0
        ? Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(2))
        : null;

    return NextResponse.json(
      createSuccessResponse(
        {
          totalConversations: total,
          openConversations: open,
          pendingConversations: pending,
          resolvedConversations: resolved,
          avgFirstResponseSeconds,
          avgCsat,
          csatCount: ratings.length,
        },
        requestId,
      ),
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
