import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { logEvent } from "@/lib/logging/logger";
import { enforceRateLimit } from "@/lib/rate-limit/distributed-limiter";
import { RATE_LIMIT_POLICIES } from "@/lib/rate-limit/rate-limiter";
import { assertMutationCsrf, extractClientIp } from "@/lib/security/server-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { verifyOtpDtoSchema } from "@/lib/validation/schemas";
import { OTP_CHALLENGE_COOKIE, verifyLoginOtp } from "@/services/auth/otp-auth-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const challengeId = req.cookies.get(OTP_CHALLENGE_COOKIE)?.value;
    if (!challengeId) {
      throw new AppError({
        code: "UNAUTHORIZED",
        message: "No active verification challenge. Please sign in again.",
        statusCode: 401,
      });
    }

    const rl = await enforceRateLimit(RATE_LIMIT_POLICIES.OTP_VERIFY_CHALLENGE, challengeId);
    if (!rl.allowed) {
      throw new AppError({
        code: "RATE_LIMITED",
        message: "Too many verification attempts.",
        statusCode: 429,
      });
    }

    const parsed = verifyOtpDtoSchema.safeParse(await req.json());
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Please enter a valid 6-digit verification code.",
        statusCode: 400,
      });
    }

    const verified = await verifyLoginOtp({
      challengeId,
      code: parsed.data.code,
      ipAddress: extractClientIp(req),
    });

    // Resolve the user's primary active workspace so returning users go straight to their dashboard
    // instead of being sent back to /onboarding.
    let workspaceSlug: string | null = null;
    try {
      const admin = createSupabaseAdminClient();
      const { data: membership, error: membershipErr } = await admin
        .from("workspace_members")
        .select("joined_at, workspaces!inner ( slug, status )")
        .eq("user_id", verified.userId)
        .eq("status", "ACTIVE")
        .eq("workspaces.status", "ACTIVE")
        .order("joined_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (membershipErr) {
        logEvent("warn", "auth.verify_otp_workspace_lookup_failed", {
          requestId,
          pgCode: membershipErr.code ?? null,
        });
      }

      const wsRaw = membership?.workspaces as
        { slug?: string } | Array<{ slug?: string }> | null | undefined;
      const slugValue = Array.isArray(wsRaw) ? wsRaw[0]?.slug : wsRaw?.slug;
      workspaceSlug = typeof slugValue === "string" && slugValue.trim() ? slugValue.trim() : null;
    } catch {
      workspaceSlug = null;
    }

    const redirectTo = workspaceSlug ? `/w/${workspaceSlug}` : "/onboarding";

    const res = NextResponse.json(
      createSuccessResponse(
        { authenticated: true, userId: verified.userId, workspaceSlug, redirectTo },
        requestId,
      ),
      { status: 200 },
    );
    res.cookies.delete(OTP_CHALLENGE_COOKIE);
    return res;
  } catch (err) {
    const safe = toSafeApiError(err, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
