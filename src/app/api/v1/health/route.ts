import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/config/env.server";
import { createSuccessResponse } from "@/lib/errors/app-error";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/**
 * Separated Liveness (`GET /api/v1/health`) and Readiness (`GET /api/v1/health?check=ready`).
 * Never exposes secret values, connection strings, or internal stack traces.
 */
export async function GET(req: NextRequest) {
  const requestId = crypto.randomUUID();
  const isReadinessCheck = req.nextUrl.searchParams.get("check") === "ready";

  let envValid = false;
  let supabaseConfigured = false;
  let resendConfigured = false;
  let otpSecretConfigured = false;
  let redisConfigured = false;
  let databaseStatus: "ok" | "not_configured" | "unreachable" = "not_configured";

  try {
    const env = getServerEnv();
    envValid = true;
    supabaseConfigured = Boolean(
      env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    );
    resendConfigured = Boolean(env.RESEND_API_KEY);
    otpSecretConfigured = Boolean(env.OTP_HMAC_SECRET);
    redisConfigured = Boolean(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN);

    if (isReadinessCheck && supabaseConfigured && env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        const admin = createSupabaseAdminClient();
        const { error } = await admin.from("subscription_plans").select("id").limit(1);
        databaseStatus = error ? "unreachable" : "ok";
      } catch {
        databaseStatus = "unreachable";
      }
    }
  } catch {
    envValid = false;
  }

  const ready =
    !isReadinessCheck ||
    (envValid &&
      (databaseStatus === "ok" ||
        (process.env.NODE_ENV !== "production" && databaseStatus === "not_configured")));

  return NextResponse.json(
    createSuccessResponse(
      {
        status: ready ? "ok" : "degraded",
        probe: isReadinessCheck ? "readiness" : "liveness",
        service: "pingdesk",
        timestamp: new Date().toISOString(),
        readiness: {
          envValid,
          supabaseConfigured,
          resendConfigured,
          otpSecretConfigured,
          redisConfigured,
          databaseStatus,
        },
      },
      requestId,
    ),
    {
      status: ready ? 200 : 503,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
