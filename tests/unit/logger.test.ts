import { describe, expect, it } from "vitest";
import { redactSensitiveData } from "@/lib/logging/redact";

describe("Structured Logger Redaction (Error, Headers, Map, Set, URL, Bearer, Cookie, Circular)", () => {
  it("redacts Error messages, suppresses stack traces in production, and preserves safe metadata", () => {
    const err = new Error(
      "Upstream failed with Authorization Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig on https://admin:superpass@db.pingdesk.io/v1?token=abc123&safe=1",
    );
    const prodRedacted = redactSensitiveData({ err }, 0, new WeakSet(), true) as {
      err: Record<string, unknown>;
    };

    expect(prodRedacted.err.name).toBe("Error");
    expect(prodRedacted.err.stack).toBeUndefined();
    expect(prodRedacted.err.message).toContain("Bearer [REDACTED]");
    expect(prodRedacted.err.message).toContain("REDACTED:REDACTED@db.pingdesk.io");
    expect(prodRedacted.err.message).toContain("token=REDACTED");
    expect(prodRedacted.err.message).toContain("safe=1");
    expect(prodRedacted.err.message).not.toContain("superpass");
    expect(prodRedacted.err.message).not.toContain("abc123");
  });

  it("redacts Headers, Map, Set, nested arrays, cookies, and circular references safely", () => {
    const headers = new Headers({
      authorization: "Bearer secret_jwt_token_value",
      cookie: "pd_otp_challenge=secret-challenge-id; sb-demo-auth-token=secret-jwt",
      "x-request-id": "req-999",
    });

    const map = new Map<string, unknown>([
      ["apiKey", "re_live_secret"],
      ["nested", { password: "p1", ok: true }],
    ]);

    const set = new Set<unknown>([
      "pd_otp_challenge=inline-secret",
      "https://pingdesk.io/callback?apikey=mykey999&mode=test",
    ]);

    const circular: Record<string, unknown> = {
      name: "root",
      secretToken: "hidden",
    };
    circular.self = circular;

    const result = redactSensitiveData({
      headers,
      map,
      set,
      circular,
      list: [{ refreshToken: "rt-123", count: 2 }],
    }) as Record<string, unknown>;

    const hOut = result.headers as Record<string, unknown>;
    expect(hOut.authorization).toBe("[REDACTED]");
    expect(hOut.cookie).toBe("[REDACTED]");
    expect(hOut["x-request-id"]).toBe("req-999");

    const mOut = result.map as Record<string, unknown>;
    expect(mOut.apiKey).toBe("[REDACTED]");
    expect((mOut.nested as Record<string, unknown>).password).toBe("[REDACTED]");
    expect((mOut.nested as Record<string, unknown>).ok).toBe(true);

    const sOut = result.set as string[];
    expect(sOut[0]).toBe("pd_otp_challenge=[REDACTED]");
    expect(sOut[1]).toContain("apikey=REDACTED");
    expect(sOut[1]).toContain("mode=test");

    const cOut = result.circular as Record<string, unknown>;
    expect(cOut.secretToken).toBe("[REDACTED]");
    expect(cOut.self).toBe("[CIRCULAR]");

    const lOut = result.list as Array<Record<string, unknown>>;
    expect(lOut[0]?.refreshToken).toBe("[REDACTED]");
    expect(lOut[0]?.count).toBe(2);
  });
});
