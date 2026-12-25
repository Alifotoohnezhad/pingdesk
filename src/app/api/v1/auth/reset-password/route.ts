import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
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
    const challengeId = req.cookies.get(RECOVERY_CHALLENGE_COOKIE)?.value;
    if (!challengeId) {
      throw new AppError({
        code: "UNAUTHORIZED",
        message: "Recovery session expired. Please request a new code.",
        statusCode: 401,
      });
    }

    const parsed = resetPasswordDtoSchema.safeParse(await req.json());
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
      ipAddress: extractClientIp(req),
    });

    const res = NextResponse.json(createSuccessResponse({ passwordReset: true }, requestId));
    res.cookies.delete(RECOVERY_CHALLENGE_COOKIE);
    return res;
  } catch (err) {
    const safe = toSafeApiError(err, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
