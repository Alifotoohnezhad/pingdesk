import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { resolveWidgetDocumentCsp } from "@/lib/widget/widget-csp";

const PROTECTED_PREFIXES = ["/w/", "/settings/", "/onboarding", "/profile"];
const AUTH_GUEST_ONLY_PATHS = ["/login", "/register"];
const BUILTIN_DEMO_SITE_KEYS = new Set(["pk_live_demo_site_01", "pk_live_your_site_key"]);

function hasSupabaseAuthCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"));
}

/**
 * Next.js 16 Proxy:
 * 1. Dynamic per-site CSP (`frame-ancestors`) on `/widget/:siteKey` derived strictly from DB `site_domains`.
 * 2. Fast-path navigation guard + official `@supabase/ssr` session cookie refresh
 *    (avoids unnecessary remote Supabase network round-trips on public pages or cookie-less requests).
 * Note: Every API route independently re-verifies auth and RBAC.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const pathname = request.nextUrl.pathname;
  const isProd = process.env.NODE_ENV === "production";

  // API routes handle their own auth, CSRF, and rate limiting directly
  if (pathname.startsWith("/api/")) {
    return response;
  }

  // Dynamic server-side CSP for embeddable widget documents (never trusts client Origin)
  if (pathname === "/widget" || pathname.startsWith("/widget/")) {
    const segments = pathname.split("/").filter(Boolean);
    const siteKey =
      segments.length === 2 && segments[0] === "widget" ? (segments[1] ?? null) : null;

    if (siteKey && BUILTIN_DEMO_SITE_KEYS.has(siteKey)) {
      response.headers.set(
        "Content-Security-Policy",
        [
          "default-src 'self'",
          "base-uri 'self'",
          "form-action 'self'",
          "frame-ancestors 'self'",
          "object-src 'none'",
          "img-src 'self' data: blob: https:",
          "font-src 'self' https://fonts.gstatic.com",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
          "connect-src 'self'",
        ].join("; "),
      );
      response.headers.set("Cache-Control", "private, no-store, max-age=0");
      return response;
    }

    const resolved = await resolveWidgetDocumentCsp({ siteKey, isProd });
    response.headers.set("Content-Security-Policy", resolved.csp);
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    response.headers.set("Vary", "Origin, Referer");
    return response;
  }

  // Enforce pre-auth cookie presence on /verify-otp
  if (pathname === "/verify-otp" && !request.cookies.get("pd_otp_challenge")?.value) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const isProtected = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));
  const isGuestOnly = AUTH_GUEST_ONLY_PATHS.includes(pathname);

  // Skip remote Supabase auth call on public routes (/, /install, /forgot-password, etc.)
  if (!isProtected && !isGuestOnly) {
    return response;
  }

  const hasAuthCookie = hasSupabaseAuthCookie(request);

  // Fast-path redirect for protected pages when no session cookie exists (0ms, no remote call)
  if (isProtected && !hasAuthCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Fast-path pass-through for /login and /register when no session cookie exists
  if (isGuestOnly && !hasAuthCookie) {
    return response;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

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

  if (isProtected && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const isOnboardingPath = pathname === "/onboarding" || pathname === "/onboarding/workspace";
  const wantsNewWorkspace = request.nextUrl.searchParams.get("mode") === "new";

  if (user && (isGuestOnly || (isOnboardingPath && !wantsNewWorkspace))) {
    const { data: membership } = await supabase
      .from("workspace_members")
      .select("joined_at, workspaces!inner ( slug, status )")
      .eq("user_id", user.id)
      .eq("status", "ACTIVE")
      .eq("workspaces.status", "ACTIVE")
      .order("joined_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    const wsRaw = membership?.workspaces as
      { slug?: string } | Array<{ slug?: string }> | null | undefined;
    const slug = Array.isArray(wsRaw) ? wsRaw[0]?.slug : wsRaw?.slug;
    if (slug) {
      return NextResponse.redirect(new URL(`/w/${slug}`, request.url));
    }
    if (isGuestOnly) {
      return NextResponse.redirect(new URL("/onboarding", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|widget\\.js|.*\\.(?:svg|png|jpg|jpeg|webp|woff2|woff)$).*)",
  ],
};
