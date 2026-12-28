import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { writeAuditLog } from "@/lib/security/audit-log";
import { assertMutationCsrf, extractClientIp } from "@/lib/security/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { OTP_CHALLENGE_COOKIE, RECOVERY_CHALLENGE_COOKIE } from "@/services/auth/otp-auth-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    const scope = req.nextUrl.searchParams.get("scope") === "global" ? "global" : "local";

    const { error: signOutErr } = await supabase.auth.signOut({ scope });
    if (signOutErr) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Unable to revoke session cleanly.",
        statusCode: 500,
      });
    }

    if (data.user) {
      await writeAuditLog({
        actorUserId: data.user.id,
        action: scope === "global" ? "auth.logout_all_devices" : "auth.logout",
        resourceType: "user",
        resourceId: data.user.id,
        ipAddress: extractClientIp(req),
      });
    }

    const res = NextResponse.json(createSuccessResponse({ signedOut: true, scope }, requestId), {
      headers: { "Cache-Control": "no-store" },
    });
    res.cookies.delete(OTP_CHALLENGE_COOKIE);
    res.cookies.delete(RECOVERY_CHALLENGE_COOKIE);
    for (const cookie of req.cookies.getAll()) {
      if (cookie.name.startsWith("sb-")) {
        res.cookies.set(cookie.name, "", {
          path: "/",
          maxAge: 0,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
        });
      }
    }
    return res;
  } catch (err) {
    const safe = toSafeApiError(err, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
