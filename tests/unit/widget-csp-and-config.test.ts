import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolveWidgetDocumentCsp } from "@/lib/widget/widget-csp";

const { enforceRateLimitMock, createSupabaseAdminClientMock } = vi.hoisted(() => ({
  enforceRateLimitMock: vi.fn(),
  createSupabaseAdminClientMock: vi.fn(),
}));

vi.mock("@/lib/rate-limit/distributed-limiter", () => ({
  enforceRateLimit: enforceRateLimitMock,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: createSupabaseAdminClientMock,
}));

import { GET } from "@/app/api/v1/widget/[siteKey]/config/route";

describe("Stage A — Widget CSP (C-1), Origin Cache Isolation (H-2), and Config Rate Limit (H-3)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enforceRateLimitMock.mockResolvedValue({
      allowed: true,
      remaining: 119,
      limit: 120,
      retryAfterSeconds: 0,
    });
  });

  it("resolves dynamic frame-ancestors strictly from registered site_domains and never trusts arbitrary origins", async () => {
    const fetcher = {
      fetchActiveSiteDomains: vi.fn().mockResolvedValue({
        siteActive: true,
        rules: [
          { hostname: "shop.example.com", allowSubdomains: false },
          { hostname: "docs.example.com", allowSubdomains: true },
        ],
      }),
    };

    const res = await resolveWidgetDocumentCsp({
      siteKey: "pk_live_1234567890abcdef",
      isProd: true,
      fetcher,
    });

    expect(res.siteActive).toBe(true);
    expect(res.frameAncestors).toBe(
      "frame-ancestors 'self' https://shop.example.com https://docs.example.com https://*.docs.example.com",
    );
    expect(res.csp).toContain("frame-ancestors 'self' https://shop.example.com");
    expect(res.csp).not.toContain("unsafe-eval");
  });

  it("fails closed to frame-ancestors 'none' for inactive/paused sites, invalid siteKey, or empty domains in prod", async () => {
    const inactive = await resolveWidgetDocumentCsp({
      siteKey: "pk_live_1234567890abcdef",
      isProd: true,
      fetcher: {
        fetchActiveSiteDomains: vi.fn().mockResolvedValue({ siteActive: false, rules: [] }),
      },
    });
    expect(inactive.frameAncestors).toBe("frame-ancestors 'none'");
    expect(inactive.siteActive).toBe(false);

    const invalidKey = await resolveWidgetDocumentCsp({
      siteKey: "evil' OR 1=1",
      isProd: true,
      fetcher: {
        fetchActiveSiteDomains: vi.fn(),
      },
    });
    expect(invalidKey.frameAncestors).toBe("frame-ancestors 'none'");

    const emptyDomainsProd = await resolveWidgetDocumentCsp({
      siteKey: "pk_live_1234567890abcdef",
      isProd: true,
      fetcher: {
        fetchActiveSiteDomains: vi.fn().mockResolvedValue({ siteActive: true, rules: [] }),
      },
    });
    expect(emptyDomainsProd.frameAncestors).toBe("frame-ancestors 'none'");
  });

  it("reflects domain removal immediately on next request without stale cache", async () => {
    const domains = [{ hostname: "client-a.example.com", allowSubdomains: false }];
    const fetcher = {
      fetchActiveSiteDomains: vi.fn().mockImplementation(async () => ({
        siteActive: true,
        rules: [...domains],
      })),
    };

    const before = await resolveWidgetDocumentCsp({
      siteKey: "pk_live_1234567890abcdef",
      isProd: true,
      fetcher,
    });
    expect(before.frameAncestors).toContain("https://client-a.example.com");

    domains.pop();
    const after = await resolveWidgetDocumentCsp({
      siteKey: "pk_live_1234567890abcdef",
      isProd: true,
      fetcher,
    });
    expect(after.frameAncestors).toBe("frame-ancestors 'none'");
  });

  it("enforces Origin isolation with private no-store + Vary headers in both orderings (H-2)", async () => {
    createSupabaseAdminClientMock.mockReturnValue({
      from: (table: string) => {
        if (table === "sites") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: "site-1",
                      workspace_id: "ws-1",
                      name: "Shop",
                      status: "ACTIVE",
                      workspaces: { status: "ACTIVE" },
                      site_domains: [{ hostname: "allowed.example.com", allow_subdomains: false }],
                    },
                  }),
                }),
              }),
            }),
          };
        }
        if (table === "widget_configs") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { published_config: { brandHex: "#4F46E5" }, published_version: 2 },
                }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: async () => ({ data: [] }),
              }),
            }),
          }),
        };
      },
    });

    const siteKey = "pk_live_1234567890abcdef";
    const allowedReq = new NextRequest(`https://pingdesk.test/api/v1/widget/${siteKey}/config`, {
      headers: { origin: "https://allowed.example.com" },
    });
    const blockedReq = new NextRequest(`https://pingdesk.test/api/v1/widget/${siteKey}/config`, {
      headers: { origin: "https://evil.example.com" },
    });

    // Ordering 1: allowed -> blocked
    const r1 = await GET(allowedReq, { params: Promise.resolve({ siteKey }) });
    expect(r1.status).toBe(200);
    expect(r1.headers.get("cache-control")).toContain("private");
    expect(r1.headers.get("cache-control")).toContain("no-store");
    expect(r1.headers.get("vary")).toContain("Origin");

    const r2 = await GET(blockedReq, { params: Promise.resolve({ siteKey }) });
    expect(r2.status).toBe(403);
    expect(r2.headers.get("cache-control")).toContain("no-store");

    // Ordering 2: blocked -> allowed
    const r3 = await GET(blockedReq, { params: Promise.resolve({ siteKey }) });
    expect(r3.status).toBe(403);
    const r4 = await GET(allowedReq, { params: Promise.resolve({ siteKey }) });
    expect(r4.status).toBe(200);
  });

  it("enforces WIDGET_CONFIG_IP rate limit with 429 and Retry-After (H-3)", async () => {
    enforceRateLimitMock.mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      limit: 120,
      retryAfterSeconds: 42,
    });

    const siteKey = "pk_live_1234567890abcdef";
    const req = new NextRequest(`https://pingdesk.test/api/v1/widget/${siteKey}/config`, {
      headers: { "x-forwarded-for": "203.0.113.10" },
    });

    const res = await GET(req, { params: Promise.resolve({ siteKey }) });
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("42");
    expect(enforceRateLimitMock).toHaveBeenCalledWith(
      expect.objectContaining({ scope: "widget:config:ip" }),
      "203.0.113.10",
    );
  });
});
