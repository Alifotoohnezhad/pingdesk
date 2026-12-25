import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/config/env.server";
import { AppError } from "@/lib/errors/app-error";

/**
 * Privileged Service Role client restricted strictly to server-only internal operations
 * (OTP challenge RPCs, rate-limit RPCs, visitor session validation, outbox worker).
 * Every call site MUST perform explicit server-side authorization first.
 */
export function createSupabaseAdminClient() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "Supabase admin configuration is missing.",
      statusCode: 500,
    });
  }

  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
