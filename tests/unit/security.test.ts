import { describe, expect, it } from "vitest";
import { computeOtpHmac, generateSixDigitOtp, verifyOtpHmac } from "@/lib/security/otp-crypto";
import { AppError, toSafeApiError } from "@/lib/errors/app-error";

describe("OTP Cryptography & Safe API Error Serialization", () => {
  const secret = "k9#mP2$vL8@xQ4!nR7^wT1&zB5*cF3(yH6";

  it("generates 6-digit numeric OTP and binds HMAC to challengeId + normalized email", () => {
    const code = generateSixDigitOtp();
    expect(code).toMatch(/^\d{6}$/);

    const mac = computeOtpHmac({
      secret,
      challengeId: "11111111-1111-4111-8111-111111111111",
      email: "Ali@PingDesk.io ",
      code,
    });
    expect(mac).toMatch(/^[0-9a-f]{64}$/);

    expect(
      verifyOtpHmac({
        secret,
        challengeId: "11111111-1111-4111-8111-111111111111",
        email: "ali@pingdesk.io",
        candidateCode: code,
        expectedMacHex: mac,
      }),
    ).toBe(true);
  });

  it("rejects wrong code, changed email, changed challengeId, malformed OTP, and invalid HMAC hex", () => {
    const challengeId = "11111111-1111-4111-8111-111111111111";
    const mac = computeOtpHmac({
      secret,
      challengeId,
      email: "ali@pingdesk.io",
      code: "482910",
    });

    // Wrong code
    expect(
      verifyOtpHmac({
        secret,
        challengeId,
        email: "ali@pingdesk.io",
        candidateCode: "482911",
        expectedMacHex: mac,
      }),
    ).toBe(false);

    // Changed email
    expect(
      verifyOtpHmac({
        secret,
        challengeId,
        email: "other@pingdesk.io",
        candidateCode: "482910",
        expectedMacHex: mac,
      }),
    ).toBe(false);

    // Changed challengeId (cross-challenge replay)
    expect(
      verifyOtpHmac({
        secret,
        challengeId: "22222222-2222-4222-8222-222222222222",
        email: "ali@pingdesk.io",
        candidateCode: "482910",
        expectedMacHex: mac,
      }),
    ).toBe(false);

    // Malformed OTP inputs
    for (const badCode of ["", "12345", "1234567", "abcdef", "482910 ", " 482910"]) {
      expect(
        verifyOtpHmac({
          secret,
          challengeId,
          email: "ali@pingdesk.io",
          candidateCode: badCode,
          expectedMacHex: mac,
        }),
      ).toBe(false);
    }

    // Invalid expectedMacHex (short, non-hex, oversized)
    for (const badHex of ["", "zzzz", mac.slice(0, 32), `${mac}aa`, "g".repeat(64)]) {
      expect(
        verifyOtpHmac({
          secret,
          challengeId,
          email: "ali@pingdesk.io",
          candidateCode: "482910",
          expectedMacHex: badHex,
        }),
      ).toBe(false);
    }
  });

  it("eliminates delimiter ambiguity and rejects weak secrets or invalid emails", () => {
    const macA = computeOtpHmac({
      secret,
      challengeId: "a:b",
      email: "c@pingdesk.io",
      code: "123456",
    });
    const macB = computeOtpHmac({
      secret,
      challengeId: "a",
      email: "b:c@pingdesk.io",
      code: "123456",
    });
    expect(macA).not.toBe(macB);

    expect(() =>
      computeOtpHmac({
        secret: "a".repeat(40),
        challengeId: "chal-1",
        email: "ali@pingdesk.io",
        code: "123456",
      }),
    ).toThrow(/distinct characters/);

    expect(() =>
      computeOtpHmac({
        secret,
        challengeId: "chal-1",
        email: "not-an-email",
        code: "123456",
      }),
    ).toThrow(/Invalid email format/);
  });

  it("redacts sensitive AppError details and masks 5xx internal error messages", () => {
    const clientErr = toSafeApiError(
      new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid request payload",
        statusCode: 400,
        details: {
          field: "email",
          otpCode: "482910",
          authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.secretpayload.sig",
        },
      }),
      "req-400",
    );
    expect(clientErr.statusCode).toBe(400);
    if (!clientErr.body.success) {
      expect(clientErr.body.error.details?.field).toBe("email");
      expect(clientErr.body.error.details?.otpCode).toBe("[REDACTED]");
      expect(clientErr.body.error.details?.authorization).toBe("[REDACTED]");
    }

    const serverAppErr = toSafeApiError(
      new AppError({
        code: "INTERNAL_ERROR",
        message: "FATAL: password authentication failed for postgres",
        statusCode: 500,
        details: { sql: "SELECT * FROM auth_otp_challenges" },
      }),
      "req-500",
    );
    expect(serverAppErr.statusCode).toBe(500);
    if (!serverAppErr.body.success) {
      expect(serverAppErr.body.error.message).toBe("An unexpected internal error occurred.");
      expect(serverAppErr.body.error.details).toBeUndefined();
    }

    const unknownErr = toSafeApiError(new Error("raw postgres stack leak"), "req-raw");
    expect(unknownErr.statusCode).toBe(500);
    if (!unknownErr.body.success) {
      expect(unknownErr.body.error.message).not.toContain("postgres");
    }
  });
});
