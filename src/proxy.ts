import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { resolveWidgetDocumentCsp } from "@/lib/widget/widget-csp";

const PROTECTED_PREFIXES = ["/w/", "/settings/", "/onboarding"];
const AUTH_GUEST_ONLY_PATHS = ["/login", "/register"];

/**
 * Next.js 16 Proxy:
 * 1. Dynamic per-site CSP (`frame-ancestors`) on `/widget/:siteKey` derived strictly from DB `site_domains`.
 * 2. Initial navigation guard + official `@supabase/ssr` session cookie refresh.
 * Note: Every API route independently re-verifies auth and RBAC.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const pathname = request.nextUrl.pathname;
  const isProd = process.env.NODE_ENV === "production";

  // Dynamic server-side CSP for embeddable widget documents (never trusts client Origin)
  if (pathname === "/widget" || pathname.startsWith("/widget/")) {
    const segments = pathname.split("/").filter(Boolean);
    const siteKey =
      segments.length === 2 && segments[0] === "widget" ? (segments[1] ?? null) : null;
    const resolved = await resolveWidgetDocumentCsp({ siteKey, isProd });
    response.headers.set("Content-Security-Policy", resolved.csp);
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    response.headers.set("Vary", "Origin, Referer");
    return response;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  // Enforce pre-auth cookie presence on /verify-otp
  if (pathname === "/verify-otp" && !request.cookies.get("pd_otp_challenge")?.value) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (!supabaseUrl || !supabaseKey) {
    return response;
  }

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
