import { describe, expect, it } from "vitest";
import {
  isTrustedMutationOrigin,
  isUnsafeHttpMethod,
  sanitizeRedirectPath,
} from "@/lib/security/csrf";

describe("CSRF Origin Validation & Hardened Open Redirect Protection", () => {
  const allowedOrigins = ["https://app.pingdesk.io", "https://staging.pingdesk.io"];

  it("distinguishes safe vs unsafe HTTP methods (fail-closed on unknown)", () => {
    expect(isUnsafeHttpMethod("GET")).toBe(false);
    expect(isUnsafeHttpMethod("HEAD")).toBe(false);
    expect(isUnsafeHttpMethod("OPTIONS")).toBe(false);
    expect(isUnsafeHttpMethod("POST")).toBe(true);
    expect(isUnsafeHttpMethod("PUT")).toBe(true);
    expect(isUnsafeHttpMethod("PATCH")).toBe(true);
    expect(isUnsafeHttpMethod("DELETE")).toBe(true);
    expect(isUnsafeHttpMethod("")).toBe(true);
    expect(isUnsafeHttpMethod("CUSTOM")).toBe(true);
  });

  it("allows safe methods and rejects missing Origin/Referer, Origin: null, and cross-site Sec-Fetch-Site", () => {
    // Safe GET allowed
    expect(
      isTrustedMutationOrigin({
        method: "GET",
        originHeader: null,
        refererHeader: null,
        allowedOrigins,
      }),
    ).toBe(true);

    // Trusted POST Origin allowed
    expect(
      isTrustedMutationOrigin({
        method: "POST",
        originHeader: "https://app.pingdesk.io",
        refererHeader: null,
        secFetchSiteHeader: "same-origin",
        allowedOrigins,
      }),
    ).toBe(true);

    // Fallback to trusted Referer when Origin is absent
    expect(
      isTrustedMutationOrigin({
        method: "POST",
        originHeader: null,
        refererHeader: "https://staging.pingdesk.io/w/acme/inbox",
        secFetchSiteHeader: "same-origin",
        allowedOrigins,
      }),
    ).toBe(true);

    // Missing both Origin and Referer on POST -> REJECT
    expect(
      isTrustedMutationOrigin({
        method: "POST",
        originHeader: null,
        refererHeader: null,
        secFetchSiteHeader: "same-origin", // Sec-Fetch-Site alone never substitutes Origin
        allowedOrigins,
      }),
    ).toBe(false);

    // Origin: null -> REJECT even if Referer looks valid
    expect(
      isTrustedMutationOrigin({
        method: "POST",
        originHeader: "null",
        refererHeader: "https://app.pingdesk.io/login",
        allowedOrigins,
      }),
    ).toBe(false);

    // Sec-Fetch-Site: cross-site -> REJECT as additional defense signal
    expect(
      isTrustedMutationOrigin({
        method: "DELETE",
        originHeader: "https://app.pingdesk.io",
        refererHeader: null,
        secFetchSiteHeader: "cross-site",
        allowedOrigins,
      }),
    ).toBe(false);

    // Untrusted Origin -> REJECT
    expect(
      isTrustedMutationOrigin({
        method: "PATCH",
        originHeader: "https://evil.pingdesk.io.attacker.com",
        refererHeader: null,
        allowedOrigins,
      }),
    ).toBe(false);
  });

  it("permits safe relative internal paths and blocks all encoded, backslash, and control-char open redirects", () => {
    expect(sanitizeRedirectPath("/w/acme/s/123/inbox?tab=open#top")).toBe(
      "/w/acme/s/123/inbox?tab=open#top",
    );
    expect(sanitizeRedirectPath("/settings/security/mfa")).toBe("/settings/security/mfa");

    const maliciousPaths = [
      "//evil.com/phish",
      "///evil.com",
      "/\\evil.com",
      "\\evil.com",
      "/\t/evil.com",
      "/\n/evil.com",
      "/\r/evil.com",
      "/\u0000//evil.com",
      "/%2f%2fevil.com",
      "/%2F%2Fevil.com",
      "/%5cevil.com",
      "/%5Cevil.com",
      "https://evil.com",
      "http://evil.com",
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "/https://evil.com",
      "/%E0%A4%A", // malformed percent encoding
    ];

    for (const bad of maliciousPaths) {
      expect(sanitizeRedirectPath(bad, "/login")).toBe("/login");
    }
  });
});
