import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { canManageTargetRole } from "@/config/permissions";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { writeAuditLog } from "@/lib/security/audit-log";
import {
  assertMutationCsrf,
  extractClientIp,
  requireTenantPermission,
} from "@/lib/security/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { inviteMemberDtoSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const body: unknown = await req.json().catch(() => null);
    const parsed = inviteMemberDtoSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid invitation payload.",
        statusCode: 400,
      });
    }

    const ctx = await requireTenantPermission({
      workspaceId: parsed.data.workspaceId,
      siteId: parsed.data.siteId,
      permission: "team:manage",
    });

    const effectiveSiteRole = ctx.siteRole ?? ctx.workspaceRole;
    if (
      !canManageTargetRole(ctx.workspaceRole, parsed.data.role) ||
      !canManageTargetRole(effectiveSiteRole, parsed.data.role)
    ) {
      throw new AppError({
        code: "FORBIDDEN",
        message: "Cannot invite a member with equal or higher role.",
        statusCode: 403,
      });
    }

    const rawToken = crypto.randomBytes(24).toString("base64url");
    const tokenHash = crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("site_invitations")
      .insert({
        workspace_id: ctx.workspaceId,
        site_id: parsed.data.siteId,
        email: parsed.data.email.toLowerCase(),
        role: parsed.data.role,
        token_hash: tokenHash,
        invited_by: ctx.userId,
        expires_at: expiresAt,
      })
      .select("id, email, role, expires_at")
      .single();

    if (error || !data) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to create team invitation.",
        statusCode: 500,
      });
    }

    await writeAuditLog({
      workspaceId: ctx.workspaceId,
      siteId: parsed.data.siteId,
      actorUserId: ctx.userId,
      action: "team.invitation_created",
      resourceType: "site_invitation",
      resourceId: data.id as string,
      metadata: { role: parsed.data.role },
      ipAddress: extractClientIp(req),
    });

    return NextResponse.json(
      createSuccessResponse(
        { invitation: data, invitePath: `/invitations/${rawToken}` },
        requestId,
      ),
      { status: 201 },
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
