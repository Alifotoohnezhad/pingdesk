import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getServerEnv } from "@/config/env.server";
import { AppError } from "@/lib/errors/app-error";

/**
 * Official @supabase/ssr server client for Route Handlers & Server Components.
 * Always use supabase.auth.getUser() (never getSession()) to verify identity server-side.
 */
export async function createSupabaseServerClient() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "Supabase server configuration is missing.",
      statusCode: 500,
    });
  }

  const cookieStore = await cookies();
  const isProd = env.NODE_ENV === "production";

  return createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, {
                ...options,
                secure: isProd,
                sameSite: "lax",
                path: "/",
              });
            }
          } catch {
            // Ignored when invoked inside a read-only Server Component; proxy.ts handles refresh
          }
        },
      },
    },
  );
}

/**
 * Ephemeral, non-persisting Supabase Auth client used strictly during Login Step 1
 * to verify email/password WITHOUT issuing any browser session cookie before Email OTP completes.
 */
export function createEphemeralAuthClient() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "Supabase authentication configuration is missing.",
      statusCode: 500,
    });
  }

  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
