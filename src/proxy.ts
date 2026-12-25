import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/w/", "/settings/", "/onboarding"];
const AUTH_GUEST_ONLY_PATHS = ["/login", "/register"];

/**
 * Next.js 16 Proxy (initial navigation guard + official @supabase/ssr session cookie refresh).
 * Note: Every API route and Server Action independently re-verifies auth and RBAC.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const pathname = request.nextUrl.pathname;

  // Enforce pre-auth cookie presence on /verify-otp
  if (pathname === "/verify-otp" && !request.cookies.get("pd_otp_challenge")?.value) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (!supabaseUrl || !supabaseKey) {
    return response;
  }

  const isProd = process.env.NODE_ENV === "production";

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, {
            ...options,
            secure: isProd,
            sameSite: "lax",
            path: "/",
          });
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isProtected = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));
  if (isProtected && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (AUTH_GUEST_ONLY_PATHS.includes(pathname) && user) {
    return NextResponse.redirect(new URL("/w/default", request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|widget\\.js|.*\\.(?:svg|png|jpg|jpeg|webp|woff2|woff)$).*)",
  ],
};
