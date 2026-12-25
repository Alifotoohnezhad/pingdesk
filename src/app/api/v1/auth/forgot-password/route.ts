import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { enforceRateLimit } from "@/lib/rate-limit/distributed-limiter";
import { RATE_LIMIT_POLICIES } from "@/lib/rate-limit/rate-limiter";
import { assertMutationCsrf, extractClientIp } from "@/lib/security/server-auth";
import { forgotPasswordDtoSchema } from "@/lib/validation/schemas";
import { RECOVERY_CHALLENGE_COOKIE, startPasswordRecovery } from "@/services/auth/otp-auth-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const ip = extractClientIp(req);
    const rl = await enforceRateLimit(RATE_LIMIT_POLICIES.PASSWORD_RECOVERY_IP, ip);
    if (!rl.allowed) {
      throw new AppError({ code: "RATE_LIMITED", message: "Too many requests.", statusCode: 429 });
    }

    const parsed = forgotPasswordDtoSchema.safeParse(await req.json());
    if (!parsed.success) {
      throw new AppError({ code: "VALIDATION_ERROR", message: "Invalid email.", statusCode: 400 });
    }

    const { challengeId } = await startPasswordRecovery({
      email: parsed.data.email,
      locale: parsed.data.locale ?? "fa",
      ipAddress: ip,
    });

    // Generic response regardless of whether account exists (anti-enumeration)
    const res = NextResponse.json(
      createSuccessResponse(
        { message: "If an account exists for this email, a 6-digit recovery code has been sent." },
        requestId,
      ),
      { status: 200 },
    );

    if (challengeId) {
      res.cookies.set(RECOVERY_CHALLENGE_COOKIE, challengeId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 300,
      });
    }
    return res;
  } catch (err) {
    const safe = toSafeApiError(err, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
