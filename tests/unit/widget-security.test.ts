import { describe, expect, it } from "vitest";
import {
  buildWidgetFrameAncestors,
  isOriginAllowedForSite,
  normalizeHostname,
} from "@/lib/security/domain-validator";
import {
  generateSiteKey,
  generateVisitorTokenPair,
  hashVisitorToken,
} from "@/lib/security/visitor-token";

describe("Widget Domain Validation & Frame Ancestors", () => {
  it("normalizes hostnames from bare hosts and full URLs", () => {
    expect(normalizeHostname("https://Shop.Example.COM/path?a=1")).toBe("shop.example.com");
    expect(normalizeHostname("example.org.")).toBe("example.org");
    expect(normalizeHostname("   ")).toBeNull();
  });

  it("enforces exact hostname match and rejects spoofing suffixes", () => {
    const rules = [{ hostname: "example.com", allowSubdomains: false }];
    expect(isOriginAllowedForSite({ originOrHost: "https://example.com", rules })).toBe(true);
    expect(isOriginAllowedForSite({ originOrHost: "https://evil-example.com", rules })).toBe(false);
    expect(isOriginAllowedForSite({ originOrHost: "https://sub.example.com", rules })).toBe(false);
  });

  it("allows subdomains ONLY when explicitly enabled", () => {
    const rules = [{ hostname: "example.com", allowSubdomains: true }];
    expect(isOriginAllowedForSite({ originOrHost: "https://app.example.com", rules })).toBe(true);
    expect(isOriginAllowedForSite({ originOrHost: "https://evil-example.com", rules })).toBe(false);
  });

  it("fails closed to frame-ancestors 'none' when no domains are registered", () => {
    expect(buildWidgetFrameAncestors([])).toBe("frame-ancestors 'none'");
    expect(buildWidgetFrameAncestors([{ hostname: "shop.ir", allowSubdomains: true }])).toBe(
      "frame-ancestors 'self' https://shop.ir https://*.shop.ir",
    );
  });
});

describe("Visitor Token & Site Key Security", () => {
  it("generates high-entropy visitor token pairs whose hash matches deterministically", () => {
    const a = generateVisitorTokenPair();
    const b = generateVisitorTokenPair();
    expect(a.rawToken).toMatch(/^pdv_[A-Za-z0-9_-]{32,}$/);
    expect(a.rawToken).not.toBe(b.rawToken);
    expect(a.tokenHash).toBe(hashVisitorToken(a.rawToken));
    expect(a.tokenHash).toHaveLength(64);
  });

  it("generates valid pk_live_ / pk_test_ site keys", () => {
    expect(generateSiteKey("live")).toMatch(/^pk_live_[a-f0-9]{36}$/);
    expect(generateSiteKey("test")).toMatch(/^pk_test_[a-f0-9]{36}$/);
  });
});
