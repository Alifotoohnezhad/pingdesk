import "server-only";
import crypto from "node:crypto";
import { getServerEnv } from "@/config/env.server";
import { AppError } from "@/lib/errors/app-error";
import { logEvent } from "@/lib/logging/logger";
import { sendOtpEmail } from "@/lib/notifications/email-service";
import { writeAuditLog } from "@/lib/security/audit-log";
import { computeOtpHmac, generateSixDigitOtp } from "@/lib/security/otp-crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createEphemeralAuthClient, createSupabaseServerClient } from "@/lib/supabase/server";

export const OTP_CHALLENGE_COOKIE = "pd_otp_challenge";
export const RECOVERY_CHALLENGE_COOKIE = "pd_recovery_challenge";
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes

export function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  if (local.length <= 2) return `*@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

/**
 * Revokes ALL active Supabase Auth sessions & refresh tokens globally for a user
 * using the official @supabase/auth-js v2 `admin.signOut(jwt, "global")` contract:
 * 1. Generates a server-only magiclink token_hash via Admin API.
 * 2. Exchanges it on an ephemeral non-persisting auth client (never sets browser cookies)
 *    to obtain a valid user JWT access_token.
 * 3. Calls `admin.auth.admin.signOut(accessToken, "global")` and verifies `{ error }`.
 */
export async function revokeAllUserSessionsGlobal(params: {
  admin: ReturnType<typeof createSupabaseAdminClient>;
  email: string;
  userId: string;
}): Promise<void> {
  const { data: linkData, error: linkErr } = await params.admin.auth.admin.generateLink({
    type: "magiclink",
    email: params.email,
  });

  if (linkErr || !linkData?.properties?.hashed_token) {
    logEvent("error", "auth.global_revoke_link_failed", { userId: params.userId });
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "Password updated, but failed to revoke existing sessions.",
      statusCode: 500,
    });
  }

  const ephemeral = createEphemeralAuthClient();
  const { data: verifyData, error: verifyErr } = await ephemeral.auth.verifyOtp({
    token_hash: linkData.properties.hashed_token,
    type: "magiclink",
  });

  const accessToken = verifyData?.session?.access_token;
  if (verifyErr || !accessToken) {
    logEvent("error", "auth.global_revoke_jwt_exchange_failed", { userId: params.userId });
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "Password updated, but failed to revoke existing sessions.",
      statusCode: 500,
    });
  }

  const { error: signOutErr } = await params.admin.auth.admin.signOut(accessToken, "global");
  if (signOutErr) {
    logEvent("error", "auth.global_revoke_signout_failed", { userId: params.userId });
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "Password updated, but failed to revoke existing sessions.",
      statusCode: 500,
    });
  }
}

/**
 * Registers a new user WITHOUT auto-confirming their email (`email_confirm: false`).
 * Issues a single-use 6-digit HMAC-SHA256 `SIGNUP_VERIFY` OTP challenge so email
 * ownership MUST be proven before the account becomes confirmed and usable (M-2).
 */
export async function registerUser(params: {
  fullName: string;
  email: string;
  password: string;
  locale: "fa" | "en";
  ipAddress: string;
}): Promise<{ userId: string; challengeId: string; maskedEmail: string }> {
  const env = getServerEnv();
  if (!env.OTP_HMAC_SECRET) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "OTP security configuration missing.",
      statusCode: 500,
    });
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const admin = createSupabaseAdminClient();

  const { data, error } = await admin.auth.admin.createUser({
    email: normalizedEmail,
    password: params.password,
    email_confirm: false,
    user_metadata: { full_name: params.fullName, locale: params.locale },
  });

  if (error || !data.user) {
    // Prevent email squatting & account enumeration: never reveal if email is already registered
    throw new AppError({
      code: "BAD_REQUEST",
      message: "Unable to complete registration with the provided details.",
      statusCode: 400,
    });
  }

  const userId = data.user.id;
  const { error: profileErr } = await admin.from("profiles").upsert({
    id: userId,
    email: normalizedEmail,
    full_name: params.fullName,
    locale: params.locale,
    theme: "dark",
  });
  if (profileErr) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "Failed to initialize user profile.",
      statusCode: 500,
    });
  }

  await admin
    .from("auth_otp_challenges")
    .update({ invalidated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("purpose", "SIGNUP_VERIFY")
    .is("consumed_at", null)
    .is("invalidated_at", null);

  const challengeId = crypto.randomUUID();
  const otpCode = generateSixDigitOtp();
  const otpHmac = computeOtpHmac({
    secret: env.OTP_HMAC_SECRET,
    challengeId,
    email: normalizedEmail,
    code: otpCode,
  });

  const { error: insertErr } = await admin.from("auth_otp_challenges").insert({
    id: challengeId,
    user_id: userId,
    email: normalizedEmail,
    purpose: "SIGNUP_VERIFY",
    otp_hmac: otpHmac,
    max_attempts: 5,
    expires_at: new Date(Date.now() + OTP_TTL_MS).toISOString(),
    created_ip: params.ipAddress,
  });

  if (insertErr) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "Failed to create email verification challenge.",
      statusCode: 500,
    });
  }

  const emailRes = await sendOtpEmail({
    to: normalizedEmail,
    otpCode,
    purpose: "SIGNUP_VERIFY",
    locale: params.locale,
  });

  if (!emailRes.sent) {
    // Roll back unconfirmed user & challenge so the user is never stranded after a failed email delivery
    await admin.from("auth_otp_challenges").delete().eq("id", challengeId);
    await admin.from("profiles").delete().eq("id", userId);
    await admin.auth.admin.deleteUser(userId);
    throw new AppError({
      code: "EMAIL_DELIVERY_FAILED",
      message:
        emailRes.reason === "SANDBOX_RECIPIENT_RESTRICTED"
          ? "Resend sandbox (onboarding@resend.dev) can only send to your own email address. Verify a domain in Resend or use your Resend account email."
          : emailRes.reason === "NOT_CONFIGURED"
            ? "Email service (RESEND_API_KEY) is not configured on the server."
            : "Failed to send verification email. Please check your email address and Resend settings.",
      statusCode: 503,
    });
  }

  await writeAuditLog({
    actorUserId: userId,
    action: "auth.register_pending_verification",
    resourceType: "user",
    resourceId: userId,
    ipAddress: params.ipAddress,
  });

  return { userId, challengeId, maskedEmail: maskEmail(normalizedEmail) };
}

/**
 * Step 1 of Login: Verifies email & password via ephemeral non-persisting client.
 * Issues NO full Supabase session cookie — only a server-side HMAC OTP challenge.
 */
export async function startLoginWithOtp(params: {
  email: string;
  password: string;
  locale: "fa" | "en";
  ipAddress: string;
}): Promise<{ challengeId: string; maskedEmail: string }> {
  const env = getServerEnv();
  if (!env.OTP_HMAC_SECRET) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "OTP security configuration missing.",
      statusCode: 500,
    });
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const ephemeral = createEphemeralAuthClient();
  const { data: signInData, error: signInErr } = await ephemeral.auth.signInWithPassword({
    email: normalizedEmail,
    password: params.password,
  });

  if (signInErr || !signInData.user) {
    await writeAuditLog({
      action: "auth.login_failed",
      resourceType: "auth",
      metadata: { reason: "invalid_credentials" },
      ipAddress: params.ipAddress,
    });
    // Generic message prevents account enumeration
    throw new AppError({
      code: "UNAUTHORIZED",
      message: "Invalid email or password.",
      statusCode: 401,
    });
  }

  const userId = signInData.user.id;
  const admin = createSupabaseAdminClient();

  // Invalidate any previous active LOGIN_OTP challenges before issuing a new one
  await admin
    .from("auth_otp_challenges")
    .update({ invalidated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("purpose", "LOGIN_OTP")
    .is("consumed_at", null)
    .is("invalidated_at", null);

  const challengeId = crypto.randomUUID();
  const otpCode = generateSixDigitOtp();
  const otpHmac = computeOtpHmac({
    secret: env.OTP_HMAC_SECRET,
    challengeId,
    email: normalizedEmail,
    code: otpCode,
  });

  const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
  const { error: insertErr } = await admin.from("auth_otp_challenges").insert({
    id: challengeId,
    user_id: userId,
    email: normalizedEmail,
    purpose: "LOGIN_OTP",
    otp_hmac: otpHmac,
    max_attempts: 5,
    expires_at: expiresAt,
    created_ip: params.ipAddress,
  });

  if (insertErr) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "Failed to create verification challenge.",
      statusCode: 500,
    });
  }

  const emailRes = await sendOtpEmail({
    to: normalizedEmail,
    otpCode,
    purpose: "LOGIN_OTP",
    locale: params.locale,
  });

  if (!emailRes.sent) {
    await admin
      .from("auth_otp_challenges")
      .update({ invalidated_at: new Date().toISOString() })
      .eq("id", challengeId);
    throw new AppError({
      code: "EMAIL_DELIVERY_FAILED",
      message:
        emailRes.reason === "SANDBOX_RECIPIENT_RESTRICTED"
          ? "Resend sandbox (onboarding@resend.dev) can only send to your own email address. Verify a domain in Resend or use your Resend account email."
          : emailRes.reason === "NOT_CONFIGURED"
            ? "Email service (RESEND_API_KEY) is not configured on the server."
            : "Failed to send verification email. Please check your email address and Resend settings.",
      statusCode: 503,
    });
  }

  return { challengeId, maskedEmail: maskEmail(normalizedEmail) };
}

/**
 * Step 2 of Login or Signup Verification:
 * Consumes LOGIN_OTP or SIGNUP_VERIFY atomically in PostgreSQL RPC.
 * - For SIGNUP_VERIFY: confirms `email_confirm: true` ONLY after atomic OTP verification succeeds,
 *   then establishes the official @supabase/ssr authenticated session.
 * - For LOGIN_OTP: establishes the official @supabase/ssr authenticated session.
 */
export async function verifyLoginOtp(params: {
  challengeId: string;
  code: string;
  ipAddress: string;
}): Promise<{ userId: string; purpose: "LOGIN_OTP" | "SIGNUP_VERIFY" }> {
  const env = getServerEnv();
  if (!env.OTP_HMAC_SECRET) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "OTP security configuration missing.",
      statusCode: 500,
    });
  }

  const admin = createSupabaseAdminClient();
  const { data: challengeRow } = await admin
    .from("auth_otp_challenges")
    .select("id, email, purpose")
    .eq("id", params.challengeId)
    .in("purpose", ["LOGIN_OTP", "SIGNUP_VERIFY"])
    .maybeSingle();

  if (!challengeRow) {
    throw new AppError({
      code: "UNAUTHORIZED",
      message: "Verification challenge expired or invalid.",
      statusCode: 401,
    });
  }

  const purpose = challengeRow.purpose as "LOGIN_OTP" | "SIGNUP_VERIFY";

  const expectedHmac = computeOtpHmac({
    secret: env.OTP_HMAC_SECRET,
    challengeId: challengeRow.id as string,
    email: challengeRow.email as string,
    code: params.code,
  });

  const { data: rpcRows, error: rpcErr } = await admin.rpc("consume_otp_challenge_atomic", {
    p_challenge_id: challengeRow.id,
    p_expected_hmac: expectedHmac,
  });

  if (rpcErr || !Array.isArray(rpcRows) || rpcRows.length === 0) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "OTP verification failed.",
      statusCode: 500,
    });
  }

  const outcome = rpcRows[0] as {
    outcome: string;
    user_id: string | null;
    attempts_used: number;
    max_attempts: number;
  };

  if (outcome.outcome !== "VERIFIED" || !outcome.user_id) {
    await writeAuditLog({
      action: "auth.otp_failed",
      resourceType: "auth_otp_challenge",
      resourceId: params.challengeId,
      metadata: { purpose, outcome: outcome.outcome, attemptsUsed: outcome.attempts_used },
      ipAddress: params.ipAddress,
    });
    throw new AppError({
      code: outcome.outcome === "LOCKED" ? "RATE_LIMITED" : "UNAUTHORIZED",
      message:
        outcome.outcome === "LOCKED"
          ? "Too many invalid attempts. Please sign in again."
          : "Invalid or expired verification code.",
      statusCode: outcome.outcome === "LOCKED" ? 429 : 401,
    });
  }

  if (purpose === "SIGNUP_VERIFY") {
    const { error: confirmErr } = await admin.auth.admin.updateUserById(outcome.user_id, {
      email_confirm: true,
    });
    if (confirmErr) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Unable to confirm verified email address.",
        statusCode: 500,
      });
    }
    await writeAuditLog({
      actorUserId: outcome.user_id,
      action: "auth.email_verified",
      resourceType: "user",
      resourceId: outcome.user_id,
      ipAddress: params.ipAddress,
    });
  }

  // Mint official Supabase Auth session via server-side magiclink token verification
  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: challengeRow.email as string,
  });

  if (linkErr || !linkData?.properties?.hashed_token) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "Unable to establish authenticated session.",
      statusCode: 500,
    });
  }

  const supabaseServer = await createSupabaseServerClient();
  const { error: verifyErr } = await supabaseServer.auth.verifyOtp({
    token_hash: linkData.properties.hashed_token,
    type: "magiclink",
  });

  if (verifyErr) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "Session handoff failed.",
      statusCode: 500,
    });
  }

  await writeAuditLog({
    actorUserId: outcome.user_id,
    action: purpose === "SIGNUP_VERIFY" ? "auth.signup_verified" : "auth.login_verified",
    resourceType: "user",
    resourceId: outcome.user_id,
    ipAddress: params.ipAddress,
  });

  return { userId: outcome.user_id, purpose };
}

/**
 * Initiates password recovery with generic non-enumerating behavior.
 */
export async function startPasswordRecovery(params: {
  email: string;
  locale: "fa" | "en";
  ipAddress: string;
}): Promise<{ challengeId: string | null }> {
  const env = getServerEnv();
  if (!env.OTP_HMAC_SECRET) return { challengeId: null };

  const normalizedEmail = params.email.trim().toLowerCase();
  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, email")
    .eq("email", normalizedEmail)
    .maybeSingle();

  if (!profile) {
    // Do NOT reveal account non-existence
    return { challengeId: null };
  }

  // Only recover accounts whose authoritative Supabase Auth email is verified & matches profile
  const { data: authUserResult, error: authUserErr } = await admin.auth.admin.getUserById(
    profile.id as string,
  );
  const authoritativeEmail = authUserResult?.user?.email?.trim().toLowerCase();
  const isConfirmed = Boolean(authUserResult?.user?.email_confirmed_at);
  if (
    authUserErr ||
    !authoritativeEmail ||
    authoritativeEmail !== normalizedEmail ||
    !isConfirmed
  ) {
    return { challengeId: null };
  }

  await admin
    .from("auth_otp_challenges")
    .update({ invalidated_at: new Date().toISOString() })
    .eq("user_id", profile.id)
    .eq("purpose", "PASSWORD_RECOVERY")
    .is("consumed_at", null)
    .is("invalidated_at", null);

  const challengeId = crypto.randomUUID();
  const otpCode = generateSixDigitOtp();
  const otpHmac = computeOtpHmac({
    secret: env.OTP_HMAC_SECRET,
    challengeId,
    email: normalizedEmail,
    code: otpCode,
  });

  await admin.from("auth_otp_challenges").insert({
    id: challengeId,
    user_id: profile.id,
    email: normalizedEmail,
    purpose: "PASSWORD_RECOVERY",
    otp_hmac: otpHmac,
    max_attempts: 5,
    expires_at: new Date(Date.now() + OTP_TTL_MS).toISOString(),
    created_ip: params.ipAddress,
  });

  await sendOtpEmail({
    to: normalizedEmail,
    otpCode,
    purpose: "PASSWORD_RECOVERY",
    locale: params.locale,
  });

  return { challengeId };
}

/**
 * Verifies recovery OTP atomically, updates password in Supabase Auth, and revokes all active sessions.
 */
export async function completePasswordRecovery(params: {
  challengeId: string;
  code: string;
  newPassword: string;
  ipAddress: string;
}): Promise<void> {
  const env = getServerEnv();
  if (!env.OTP_HMAC_SECRET) {
    throw new AppError({ code: "INTERNAL_ERROR", message: "Config missing.", statusCode: 500 });
  }

  const admin = createSupabaseAdminClient();
  const { data: challengeRow } = await admin
    .from("auth_otp_challenges")
    .select("id, email, purpose")
    .eq("id", params.challengeId)
    .eq("purpose", "PASSWORD_RECOVERY")
    .maybeSingle();

  if (!challengeRow) {
    throw new AppError({
      code: "UNAUTHORIZED",
      message: "Recovery code expired or invalid.",
      statusCode: 401,
    });
  }

  const expectedHmac = computeOtpHmac({
    secret: env.OTP_HMAC_SECRET,
    challengeId: challengeRow.id as string,
    email: challengeRow.email as string,
    code: params.code,
  });

  const { data: rpcRows, error: rpcErr } = await admin.rpc("consume_otp_challenge_atomic", {
    p_challenge_id: challengeRow.id,
    p_expected_hmac: expectedHmac,
  });

  if (rpcErr || !Array.isArray(rpcRows) || rpcRows.length === 0) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "Recovery verification failed.",
      statusCode: 500,
    });
  }

  const outcome = rpcRows[0] as {
    outcome: string;
    user_id: string | null;
  };

  if (outcome.outcome !== "VERIFIED" || !outcome.user_id) {
    throw new AppError({
      code: outcome.outcome === "LOCKED" ? "RATE_LIMITED" : "UNAUTHORIZED",
      message: "Invalid or expired recovery code.",
      statusCode: outcome.outcome === "LOCKED" ? 429 : 401,
    });
  }

  const { error: updateErr } = await admin.auth.admin.updateUserById(outcome.user_id, {
    password: params.newPassword,
  });

  if (updateErr) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "Unable to update password.",
      statusCode: 500,
    });
  }

  // H-1: Revoke ALL active sessions & refresh tokens globally via verified JWT + admin.signOut
  await revokeAllUserSessionsGlobal({
    admin,
    email: challengeRow.email as string,
    userId: outcome.user_id,
  });

  await writeAuditLog({
    actorUserId: outcome.user_id,
    action: "auth.password_reset_completed",
    resourceType: "user",
    resourceId: outcome.user_id,
    ipAddress: params.ipAddress,
  });
}

/**
 * Resends a fresh 6-digit OTP (for LOGIN_OTP or SIGNUP_VERIFY) while atomically
 * invalidating the previous challenge.
 */
export async function resendLoginOtp(params: {
  previousChallengeId: string;
  locale: "fa" | "en";
  ipAddress: string;
}): Promise<{ challengeId: string; maskedEmail: string }> {
  const env = getServerEnv();
  if (!env.OTP_HMAC_SECRET) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "OTP security configuration missing.",
      statusCode: 500,
    });
  }

  const admin = createSupabaseAdminClient();
  const { data: prev } = await admin
    .from("auth_otp_challenges")
    .select("id, user_id, email, purpose, consumed_at")
    .eq("id", params.previousChallengeId)
    .in("purpose", ["LOGIN_OTP", "SIGNUP_VERIFY"])
    .is("consumed_at", null)
    .maybeSingle();

  if (!prev || !prev.user_id || !prev.email) {
    throw new AppError({
      code: "UNAUTHORIZED",
      message: "Verification session expired. Please sign in again.",
      statusCode: 401,
    });
  }

  const userId = prev.user_id as string;
  const normalizedEmail = (prev.email as string).toLowerCase();
  const purpose = prev.purpose as "LOGIN_OTP" | "SIGNUP_VERIFY";

  // Invalidate previous active OTPs for the same purpose
  await admin
    .from("auth_otp_challenges")
    .update({ invalidated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("purpose", purpose)
    .is("consumed_at", null)
    .is("invalidated_at", null);

  const challengeId = crypto.randomUUID();
  const otpCode = generateSixDigitOtp();
  const otpHmac = computeOtpHmac({
    secret: env.OTP_HMAC_SECRET,
    challengeId,
    email: normalizedEmail,
    code: otpCode,
  });

  const { error: insertErr } = await admin.from("auth_otp_challenges").insert({
    id: challengeId,
    user_id: userId,
    email: normalizedEmail,
    purpose,
    otp_hmac: otpHmac,
    max_attempts: 5,
    expires_at: new Date(Date.now() + OTP_TTL_MS).toISOString(),
    created_ip: params.ipAddress,
  });

  if (insertErr) {
    throw new AppError({
      code: "INTERNAL_ERROR",
      message: "Failed to regenerate verification challenge.",
      statusCode: 500,
    });
  }

  const emailRes = await sendOtpEmail({
    to: normalizedEmail,
    otpCode,
    purpose,
    locale: params.locale,
  });

  if (!emailRes.sent) {
    await admin
      .from("auth_otp_challenges")
      .update({ invalidated_at: new Date().toISOString() })
      .eq("id", challengeId);
    throw new AppError({
      code: "EMAIL_DELIVERY_FAILED",
      message:
        emailRes.reason === "SANDBOX_RECIPIENT_RESTRICTED"
          ? "Resend sandbox (onboarding@resend.dev) can only send to your own email address. Verify a domain in Resend or use your Resend account email."
          : emailRes.reason === "NOT_CONFIGURED"
            ? "Email service (RESEND_API_KEY) is not configured on the server."
            : "Failed to send verification email. Please check your email address and Resend settings.",
      statusCode: 503,
    });
  }

  return { challengeId, maskedEmail: maskEmail(normalizedEmail) };
}
