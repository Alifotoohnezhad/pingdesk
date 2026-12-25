import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getServerEnv } from "@/config/env.server";
import { createSuccessResponse } from "@/lib/errors/app-error";

export const runtime = "nodejs";

/**
 * Liveness & non-sensitive configuration readiness probe.
 * Never exposes secret values or internal stack traces.
 * Database connectivity readiness will be added in Phase 2/3 once Supabase client is wired.
 */
export async function GET() {
  const requestId = crypto.randomUUID();

  let supabaseConfigured = false;
  let resendConfigured = false;
  let otpSecretConfigured = false;
  let envValid = false;

  try {
    const env = getServerEnv();
    envValid = true;
    supabaseConfigured = Boolean(
      env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    );
    resendConfigured = Boolean(env.RESEND_API_KEY);
    otpSecretConfigured = Boolean(env.OTP_HMAC_SECRET);
  } catch {
    envValid = false;
  }

  return NextResponse.json(
    createSuccessResponse(
      {
        status: "ok",
        service: "pingdesk",
        timestamp: new Date().toISOString(),
        readiness: {
          envValid,
          supabaseConfigured,
          resendConfigured,
          otpSecretConfigured,
          databaseConnectivity: "pending_phase_2",
        },
      },
      requestId,
    ),
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
