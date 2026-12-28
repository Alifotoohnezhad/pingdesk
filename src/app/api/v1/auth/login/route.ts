import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { logEvent } from "@/lib/logging/logger";
import { enforceRateLimit } from "@/lib/rate-limit/distributed-limiter";
import { RATE_LIMIT_POLICIES } from "@/lib/rate-limit/rate-limiter";
import { assertMutationCsrf, extractClientIp } from "@/lib/security/server-auth";
import { loginDtoSchema } from "@/lib/validation/schemas";
import { OTP_CHALLENGE_COOKIE, startLoginWithOtp } from "@/services/auth/otp-auth-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const ip = extractClientIp(req);

    const ipRl = await enforceRateLimit(RATE_LIMIT_POLICIES.AUTH_LOGIN_IP, ip);
    if (!ipRl.allowed) {
      return NextResponse.json(
        toSafeApiError(
          new AppError({
            code: "RATE_LIMITED",
            message: "Too many login attempts.",
            statusCode: 429,
          }),
          requestId,
        ).body,
        { status: 429, headers: { "Retry-After": String(ipRl.retryAfterSeconds) } },
      );
    }

    const parsed = loginDtoSchema.safeParse(await req.json());
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid email or password format.",
        statusCode: 400,
      });
    }

    const acctRl = await enforceRateLimit(
      RATE_LIMIT_POLICIES.AUTH_LOGIN_ACCOUNT,
      parsed.data.email,
    );
    if (!acctRl.allowed) {
      return NextResponse.json(
        toSafeApiError(
          new AppError({
            code: "RATE_LIMITED",
            message: "Too many login attempts.",
            statusCode: 429,
          }),
          requestId,
        ).body,
        { status: 429, headers: { "Retry-After": String(acctRl.retryAfterSeconds) } },
      );
    }

    const result = await startLoginWithOtp({
      email: parsed.data.email,
      password: parsed.data.password,
      locale: parsed.data.locale ?? "fa",
      ipAddress: ip,
    });

    const res = NextResponse.json(
      createSuccessResponse(
        { status: "OTP_PENDING", maskedEmail: result.maskedEmail, nextStep: "/verify-otp" },
        requestId,
      ),
      { status: 200 },
    );

    // Pre-auth challenge cookie ONLY (HttpOnly, 5 min) — NOT a full session!
    res.cookies.set(OTP_CHALLENGE_COOKIE, result.challengeId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 300,
    });
    return res;
  } catch (err) {
    const safe = toSafeApiError(err, requestId);
    if (safe.statusCode >= 500) {
      logEvent("error", "auth.login_internal_error", { requestId, err });
    }
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
