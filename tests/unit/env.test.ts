import { describe, expect, it } from "vitest";
import { parsePublicEnv } from "@/config/env.public";
import { parseServerEnv } from "@/config/env.server";

const VALID_PROD_ENV = {
  NODE_ENV: "production",
  NEXT_PUBLIC_APP_URL: "https://app.pingdesk.io",
  NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_demo_key_123456",
  SUPABASE_SERVICE_ROLE_KEY: "sb_secret_demo_key_123456",
  OTP_HMAC_SECRET: "k9#mP2$vL8@xQ4!nR7^wT1&zB5*cF3(yH6",
  VISITOR_TOKEN_HMAC_SECRET: "q3!W8#eR5$tY2%uI9^oP4&aS7*dF1(gH6)",
  RESEND_API_KEY: "re_live_1234567890abcdef",
  EMAIL_FROM: "PingDesk Security <security@pingdesk.io>",
  WORKER_CRON_SECRET: "z1@X4#cV7$bN2%mK9^jH5&gF8*dS3(aQ6)",
};

describe("Environment Validation (Public & Server Split)", () => {
  it("parses valid development defaults cleanly", () => {
    const pub = parsePublicEnv({});
    expect(pub.NEXT_PUBLIC_APP_NAME).toBe("PingDesk");
    expect(pub.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");

    const srv = parseServerEnv({ NODE_ENV: "development" });
    expect(srv.NODE_ENV).toBe("development");
  });

  it("rejects invalid public URLs", () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_APP_URL: "not-a-url" })).toThrow(
      /Invalid public environment configuration/,
    );
  });

  it("rejects production startup when mandatory secrets are missing", () => {
    expect(() =>
      parseServerEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_APP_URL: "https://pingdesk.io",
      }),
    ).toThrow(/Missing required production environment variable/);
  });

  it("rejects http:// NEXT_PUBLIC_APP_URL in production", () => {
    expect(() =>
      parseServerEnv({
        ...VALID_PROD_ENV,
        NEXT_PUBLIC_APP_URL: "http://app.pingdesk.io",
      }),
    ).toThrow(/must use https:\/\//);
  });

  it("rejects incomplete Upstash Redis URL/Token pairs", () => {
    expect(() =>
      parseServerEnv({
        NODE_ENV: "development",
        UPSTASH_REDIS_REST_URL: "https://demo.upstash.io",
      }),
    ).toThrow(/must be provided together/);

    expect(() =>
      parseServerEnv({
        NODE_ENV: "development",
        UPSTASH_REDIS_REST_TOKEN: "token-without-url",
      }),
    ).toThrow(/must be provided together/);
  });

  it("rejects invalid or .local EMAIL_FROM in production", () => {
    expect(() =>
      parseServerEnv({
        ...VALID_PROD_ENV,
        EMAIL_FROM: "PingDesk <security@pingdesk.local>",
      }),
    ).toThrow(/verified production domain/);

    expect(() =>
      parseServerEnv({
        ...VALID_PROD_ENV,
        EMAIL_FROM: "invalid-email-format",
      }),
    ).toThrow(/EMAIL_FROM must be a valid email/);
  });

  it("rejects weak, placeholder, or low-entropy secrets", () => {
    expect(() =>
      parseServerEnv({
        ...VALID_PROD_ENV,
        OTP_HMAC_SECRET: "a".repeat(40),
      }),
    ).toThrow(/sufficient entropy/);

    expect(() =>
      parseServerEnv({
        ...VALID_PROD_ENV,
        OTP_HMAC_SECRET: "replace-with-at-least-32-cryptographically-random-chars",
      }),
    ).toThrow(/non-placeholder/);

    expect(() =>
      parseServerEnv({
        ...VALID_PROD_ENV,
        WORKER_CRON_SECRET: "short-secret",
      }),
    ).toThrow(/Invalid server environment configuration/);
  });

  it("accepts complete valid production configuration with paired Upstash", () => {
    const srv = parseServerEnv({
      ...VALID_PROD_ENV,
      UPSTASH_REDIS_REST_URL: "https://redis.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "upstash_token_value",
    });
    expect(srv.NODE_ENV).toBe("production");
    expect(srv.EMAIL_FROM).toBe("PingDesk Security <security@pingdesk.io>");
  });
});
