import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { enforceRateLimit } from "@/lib/rate-limit/distributed-limiter";
import { RATE_LIMIT_POLICIES } from "@/lib/rate-limit/rate-limiter";
import { assertMutationCsrf, extractClientIp } from "@/lib/security/server-auth";
import { registerDtoSchema } from "@/lib/validation/schemas";
import { registerUser } from "@/services/auth/otp-auth-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const ip = extractClientIp(req);

    const rl = await enforceRateLimit(RATE_LIMIT_POLICIES.AUTH_REGISTER_IP, ip);
    if (!rl.allowed) {
      throw new AppError({
        code: "RATE_LIMITED",
        message: "Too many registration attempts. Please try again later.",
        statusCode: 429,
      });
    }

    const parsed = registerDtoSchema.safeParse(await req.json());
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Please check your registration details.",
        statusCode: 400,
      });
    }

    await registerUser({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      password: parsed.data.password,
      locale: parsed.data.locale ?? "fa",
      ipAddress: ip,
    });

    return NextResponse.json(
      createSuccessResponse({ registered: true, nextStep: "/login" }, requestId),
      { status: 201 },
    );
  } catch (err) {
    const safe = toSafeApiError(err, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
