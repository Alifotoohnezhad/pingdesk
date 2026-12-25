import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { enforceRateLimit } from "@/lib/rate-limit/distributed-limiter";
import { RATE_LIMIT_POLICIES } from "@/lib/rate-limit/rate-limiter";
import { assertMutationCsrf, extractClientIp } from "@/lib/security/server-auth";
import { OTP_CHALLENGE_COOKIE, resendLoginOtp } from "@/services/auth/otp-auth-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const ip = extractClientIp(req);
    const prevChallengeId = req.cookies.get(OTP_CHALLENGE_COOKIE)?.value;
    if (!prevChallengeId) {
      throw new AppError({
        code: "UNAUTHORIZED",
        message: "Verification session expired. Please sign in again.",
        statusCode: 401,
      });
    }

    const limit = await enforceRateLimit(
      RATE_LIMIT_POLICIES.OTP_SEND_ACCOUNT,
      `resend:${ip}:${prevChallengeId}`,
    );
    if (!limit.allowed) {
      return NextResponse.json(
        toSafeApiError(
          new AppError({
            code: "RATE_LIMITED",
            message: "Please wait before requesting another verification code.",
            statusCode: 429,
          }),
          requestId,
        ).body,
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
      );
    }

    const rawBody: unknown = await req.json().catch(() => ({}));
    const locale =
      typeof rawBody === "object" &&
      rawBody !== null &&
      "locale" in rawBody &&
      (rawBody as { locale?: unknown }).locale === "en"
        ? "en"
        : "fa";

    const result = await resendLoginOtp({
      previousChallengeId: prevChallengeId,
      locale,
      ipAddress: ip,
    });

    const response = NextResponse.json(
      createSuccessResponse({ maskedEmail: result.maskedEmail }, requestId),
      { status: 200 },
    );

    response.cookies.set(OTP_CHALLENGE_COOKIE, result.challengeId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 300,
    });

    return response;
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
