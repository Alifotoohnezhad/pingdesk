import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { enforceRateLimit } from "@/lib/rate-limit/distributed-limiter";
import { RATE_LIMIT_POLICIES } from "@/lib/rate-limit/rate-limiter";
import { assertMutationCsrf, extractClientIp } from "@/lib/security/server-auth";
import { resetPasswordDtoSchema } from "@/lib/validation/schemas";
import {
  completePasswordRecovery,
  RECOVERY_CHALLENGE_COOKIE,
} from "@/services/auth/otp-auth-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const ip = extractClientIp(req);

    const ipRl = await enforceRateLimit(RATE_LIMIT_POLICIES.PASSWORD_RECOVERY_VERIFY_IP, ip);
    if (!ipRl.allowed) {
      return NextResponse.json(
        toSafeApiError(
          new AppError({
            code: "RATE_LIMITED",
            message: "Too many password reset attempts. Please try again later.",
            statusCode: 429,
          }),
          requestId,
        ).body,
        { status: 429, headers: { "Retry-After": String(ipRl.retryAfterSeconds) } },
      );
    }

    const challengeId = req.cookies.get(RECOVERY_CHALLENGE_COOKIE)?.value;
    if (!challengeId) {
      throw new AppError({
        code: "UNAUTHORIZED",
        message: "Recovery session expired. Please request a new code.",
        statusCode: 401,
      });
    }

    // Privacy-preserving hashed challenge key prevents raw challenge cookie exposure in Redis/DB
    const challengeSubject = crypto
      .createHash("sha256")
      .update(challengeId, "utf8")
      .digest("hex")
      .slice(0, 32);

    const challengeRl = await enforceRateLimit(
      RATE_LIMIT_POLICIES.PASSWORD_RECOVERY_VERIFY_CHALLENGE,
      challengeSubject,
    );
    if (!challengeRl.allowed) {
      return NextResponse.json(
        toSafeApiError(
          new AppError({
            code: "RATE_LIMITED",
            message: "Too many verification attempts for this recovery code.",
            statusCode: 429,
          }),
          requestId,
        ).body,
        { status: 429, headers: { "Retry-After": String(challengeRl.retryAfterSeconds) } },
      );
    }

    const parsed = resetPasswordDtoSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid recovery code or password policy not met.",
        statusCode: 400,
      });
    }

    await completePasswordRecovery({
      challengeId,
      code: parsed.data.code,
      newPassword: parsed.data.newPassword,
      ipAddress: ip,
    });

    const res = NextResponse.json(
      createSuccessResponse({ passwordReset: true, sessionsRevoked: "global" }, requestId),
      { headers: { "Cache-Control": "no-store" } },
    );
    res.cookies.delete(RECOVERY_CHALLENGE_COOKIE);
    return res;
  } catch (err) {
    const safe = toSafeApiError(err, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
