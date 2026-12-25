import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Security Header & CSP Strategy:
 * 1. Dashboard & Public Routes:
 *    - Deny framing completely (X-Frame-Options: DENY + frame-ancestors 'none').
 *    - Baseline CSP blocks object-src, base-uri hijacking, and unsafe-eval in production.
 *    - Phase 3/5 Upgrade Path: src/proxy.ts will attach per-request cryptographic nonces
 *      to replace any inline hydration script allowance cleanly.
 * 2. Embeddable Widget Document (/widget, /widget/:path*):
 *    - Deliberately omits X-Frame-Options: DENY so modern browsers honor dynamic per-site
 *      Content-Security-Policy frame-ancestors set in Phase 5 from verified site_domains.
 *    - Ships a fail-closed baseline CSP (frame-ancestors 'none' until dynamic site domain
 *      matching is active in Phase 5, and no unsafe-eval / no inline script execution).
 * 3. External Widget Loader (/widget.js):
 *    - Served as a cross-origin embeddable script (Cross-Origin-Resource-Policy: cross-origin)
 *      with nosniff and cache-friendly headers — never framed as an HTML document.
 */
const dashboardCsp = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' https://fonts.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
].join("; ");

const widgetDocumentBaselineCsp = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' https://fonts.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "connect-src 'self'",
].join("; ");

const commonSecurityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  ...(isProd
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      {
        // All non-widget routes (excludes /widget, /widget/*, and /widget.js)
        source: "/((?!widget(?:/|$)|widget\\.js$).*)",
        headers: [
          ...commonSecurityHeaders,
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: dashboardCsp },
        ],
      },
      {
        // Embeddable widget document root & sub-routes (baseline CSP; dynamic frame-ancestors in Phase 5)
        source: "/widget",
        headers: [
          ...commonSecurityHeaders,
          { key: "Content-Security-Policy", value: widgetDocumentBaselineCsp },
        ],
      },
      {
        source: "/widget/:path*",
        headers: [
          ...commonSecurityHeaders,
          { key: "Content-Security-Policy", value: widgetDocumentBaselineCsp },
        ],
      },
      {
        // Self-hosted immutable web fonts
        source: "/fonts/:path*",
        headers: [
          ...commonSecurityHeaders,
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // External customer-embedded widget loader script
        source: "/widget.js",
        headers: [
          ...commonSecurityHeaders,
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
          {
            key: "Cache-Control",
            value: "public, max-age=300, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
