import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnv } from "@/config/env.public";

let browserClient: ReturnType<typeof createBrowserClient> | null = null;

/**
 * Official @supabase/ssr browser client.
 * Uses Supabase's supported cookie-chunk sync (no localStorage token storage).
 * For private Realtime channels, call syncRealtimeAuth() so supabase.realtime.setAuth(jwt)
 * uses only the official Supabase Auth access token.
 */
export function getSupabaseBrowserClient() {
  if (browserClient) return browserClient;
  const env = getPublicEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("Supabase public environment variables are not configured.");
  }

  browserClient = createBrowserClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
  return browserClient;
}

export async function syncRealtimeAuth(): Promise<boolean> {
  const supabase = getSupabaseBrowserClient();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return false;
  await supabase.realtime.setAuth(token);
  return true;
}
