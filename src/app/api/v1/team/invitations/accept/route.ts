import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { enforceRateLimit } from "@/lib/rate-limit/distributed-limiter";
import { RATE_LIMIT_POLICIES } from "@/lib/rate-limit/rate-limiter";
import {
  assertMutationCsrf,
  extractClientIp,
  requireAuthenticatedUser,
} from "@/lib/security/server-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { maskEmail } from "@/services/auth/otp-auth-service";

export const runtime = "nodejs";

const acceptSchema = z
  .object({
    token: z.string().trim().min(16).max(128),
  })
  .strict();

function hashInviteToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export async function GET(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    const ip = extractClientIp(req);
    const rl = await enforceRateLimit(RATE_LIMIT_POLICIES.AUTH_LOGIN_IP, `invite:inspect:${ip}`);
    if (!rl.allowed) {
      return NextResponse.json(
        toSafeApiError(
          new AppError({ code: "RATE_LIMITED", message: "Too many requests.", statusCode: 429 }),
          requestId,
        ).body,
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
      );
    }

    const rawToken = req.nextUrl.searchParams.get("token")?.trim() ?? "";
    if (rawToken.length < 16 || rawToken.length > 128) {
      return NextResponse.json(createSuccessResponse({ status: "NOT_FOUND" }, requestId), {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    }

    const admin = createSupabaseAdminClient();
    const { data: rows, error } = await admin.rpc("inspect_site_invitation_by_hash", {
      p_token_hash: hashInviteToken(rawToken),
    });

    if (error || !Array.isArray(rows) || rows.length === 0) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to verify invitation token.",
        statusCode: 500,
      });
    }

    const row = rows[0] as {
      status: string;
      role: string | null;
      email: string | null;
      workspace_name: string | null;
      workspace_slug: string | null;
      site_name: string | null;
      expires_at: string | null;
    };

    if (row.status === "NOT_FOUND") {
      return NextResponse.json(createSuccessResponse({ status: "NOT_FOUND" }, requestId), {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    }

    return NextResponse.json(
      createSuccessResponse(
        {
          status: row.status,
          role: row.role,
          maskedEmail: row.email ? maskEmail(row.email) : null,
          workspaceName: row.workspace_name,
          workspaceSlug: row.workspace_slug,
          siteName: row.site_name,
          expiresAt: row.expires_at,
        },
        requestId,
      ),
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, {
      status: safe.statusCode,
      headers: { "Cache-Control": "no-store" },
    });
  }
}

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    await requireAuthenticatedUser();

    const body: unknown = await req.json().catch(() => null);
    const parsed = acceptSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Valid invitation token is required.",
        statusCode: 400,
      });
    }

    const supabase = await createSupabaseServerClient();
    const { data: rows, error } = await supabase.rpc("accept_site_invitation_atomic", {
      p_token_hash: hashInviteToken(parsed.data.token),
    });

    if (error || !Array.isArray(rows) || rows.length === 0) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to accept invitation.",
        statusCode: 500,
      });
    }

    const row = rows[0] as {
      outcome: string;
      workspace_id: string | null;
      workspace_slug: string | null;
      site_id: string | null;
      role: string | null;
    };

    switch (row.outcome) {
      case "ACCEPTED":
        return NextResponse.json(
          createSuccessResponse(
            {
              accepted: true,
              workspaceId: row.workspace_id,
              workspaceSlug: row.workspace_slug,
              siteId: row.site_id,
              role: row.role,
            },
            requestId,
          ),
          { status: 200, headers: { "Cache-Control": "no-store" } },
        );
      case "NOT_FOUND":
        throw new AppError({
          code: "NOT_FOUND",
          message: "Invitation token not found.",
          statusCode: 404,
        });
      case "EXPIRED":
        throw new AppError({
          code: "BAD_REQUEST",
          message: "This invitation has expired.",
          statusCode: 410,
        });
      case "REVOKED":
        throw new AppError({
          code: "FORBIDDEN",
          message: "This invitation was revoked.",
          statusCode: 410,
        });
      case "ALREADY_ACCEPTED":
        throw new AppError({
          code: "CONFLICT",
          message: "This invitation has already been used.",
          statusCode: 409,
        });
      case "EMAIL_MISMATCH":
        throw new AppError({
          code: "FORBIDDEN",
          message: "Your signed-in email does not match the invited email address.",
          statusCode: 403,
        });
      case "TENANT_INACTIVE":
        throw new AppError({
          code: "FORBIDDEN",
          message: "Target workspace or site is not active.",
          statusCode: 403,
        });
      default:
        throw new AppError({
          code: "UNAUTHORIZED",
          message: "Authentication required to accept invitation.",
          statusCode: 401,
        });
    }
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, {
      status: safe.statusCode,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
