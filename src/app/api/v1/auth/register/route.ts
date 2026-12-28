import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { logEvent } from "@/lib/logging/logger";
import { enforceRateLimit } from "@/lib/rate-limit/distributed-limiter";
import { RATE_LIMIT_POLICIES } from "@/lib/rate-limit/rate-limiter";
import { assertMutationCsrf, extractClientIp } from "@/lib/security/server-auth";
import { registerDtoSchema } from "@/lib/validation/schemas";
import { OTP_CHALLENGE_COOKIE, registerUser } from "@/services/auth/otp-auth-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const ip = extractClientIp(req);

    const rl = await enforceRateLimit(RATE_LIMIT_POLICIES.AUTH_REGISTER_IP, ip);
    if (!rl.allowed) {
      return NextResponse.json(
        toSafeApiError(
          new AppError({
            code: "RATE_LIMITED",
            message: "Too many registration attempts. Please try again later.",
            statusCode: 429,
          }),
          requestId,
        ).body,
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
      );
    }

    const parsed = registerDtoSchema.safeParse(await req.json());
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Please check your registration details.",
        statusCode: 400,
      });
    }

    const result = await registerUser({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      password: parsed.data.password,
      locale: parsed.data.locale ?? "fa",
      ipAddress: ip,
    });

    const res = NextResponse.json(
      createSuccessResponse(
        {
          registered: true,
          status: "EMAIL_VERIFICATION_PENDING",
          maskedEmail: result.maskedEmail,
          nextStep: "/verify-otp?mode=signup",
        },
        requestId,
      ),
      { status: 201 },
    );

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
      logEvent("error", "auth.register_internal_error", { requestId, err });
    }
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
