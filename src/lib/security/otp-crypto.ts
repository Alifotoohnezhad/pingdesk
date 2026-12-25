import "server-only";
import crypto from "node:crypto";

const SIX_DIGIT_OTP_PATTERN = /^\d{6}$/;
const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/i;
const SIMPLE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;

/**
 * Generates a cryptographically secure 6-digit numeric OTP code (000000 - 999999).
 */
export function generateSixDigitOtp(): string {
  const n = crypto.randomInt(0, 1_000_000);
  return String(n).padStart(6, "0");
}

function assertValidSecret(secret: string): void {
  if (secret.length < 32 || new Set(secret).size < 8) {
    throw new Error(
      "OTP HMAC secret must be at least 32 characters with >= 8 distinct characters.",
    );
  }
}

/**
 * Builds an unambiguous length-prefixed canonical message to eliminate delimiter collision attacks.
 */
function encodeCanonicalOtpMessage(challengeId: string, email: string, code: string): string {
  const trimmedChallenge = challengeId.trim();
  const normalizedEmail = email.trim().toLowerCase();
  const trimmedCode = code.trim();

  if (!trimmedChallenge || CONTROL_CHAR_PATTERN.test(trimmedChallenge)) {
    throw new Error("Invalid OTP challenge identifier.");
  }
  if (!SIMPLE_EMAIL_PATTERN.test(normalizedEmail) || CONTROL_CHAR_PATTERN.test(normalizedEmail)) {
    throw new Error("Invalid email format for OTP MAC binding.");
  }
  if (!SIX_DIGIT_OTP_PATTERN.test(trimmedCode)) {
    throw new Error("OTP code must be exactly 6 numeric digits.");
  }

  return `${trimmedChallenge.length}:${trimmedChallenge}|${normalizedEmail.length}:${normalizedEmail}|${trimmedCode.length}:${trimmedCode}`;
}

/**
 * Computes HMAC-SHA256 binding the OTP to the server secret, challenge ID, and normalized email.
 * Plain SHA-256 on 6-digit codes is vulnerable to offline brute-force; HMAC prevents it.
 */
export function computeOtpHmac(params: {
  secret: string;
  challengeId: string;
  email: string;
  code: string;
}): string {
  assertValidSecret(params.secret);
  const message = encodeCanonicalOtpMessage(params.challengeId, params.email, params.code);
  return crypto.createHmac("sha256", params.secret).update(message, "utf8").digest("hex");
}

/**
 * Constant-time HMAC verification with strict hex validation to prevent timing side-channels and truncation bugs.
 */
export function verifyOtpHmac(params: {
  secret: string;
  challengeId: string;
  email: string;
  candidateCode: string;
  expectedMacHex: string;
}): boolean {
  assertValidSecret(params.secret);

  if (!SIX_DIGIT_OTP_PATTERN.test(params.candidateCode)) return false;
  if (!SHA256_HEX_PATTERN.test(params.expectedMacHex)) return false;

  let computedHex: string;
  try {
    computedHex = computeOtpHmac({
      secret: params.secret,
      challengeId: params.challengeId,
      email: params.email,
      code: params.candidateCode,
    });
  } catch {
    return false;
  }

  const a = Buffer.from(computedHex, "hex");
  const b = Buffer.from(params.expectedMacHex, "hex");
  if (a.length !== 32 || b.length !== 32) return false;
  return crypto.timingSafeEqual(a, b);
}
