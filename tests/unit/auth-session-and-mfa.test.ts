import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  enforceRateLimitMock,
  createSupabaseAdminClientMock,
  createEphemeralAuthClientMock,
  createSupabaseServerClientMock,
  sendOtpEmailMock,
  writeAuditLogMock,
  getServerEnvMock,
} = vi.hoisted(() => ({
  enforceRateLimitMock: vi.fn(),
  createSupabaseAdminClientMock: vi.fn(),
  createEphemeralAuthClientMock: vi.fn(),
  createSupabaseServerClientMock: vi.fn(),
  sendOtpEmailMock: vi.fn(),
  writeAuditLogMock: vi.fn(),
  getServerEnvMock: vi.fn(),
}));

vi.mock("@/config/env.server", () => ({
  getServerEnv: getServerEnvMock,
}));

vi.mock("@/lib/rate-limit/distributed-limiter", () => ({
  enforceRateLimit: enforceRateLimitMock,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: createSupabaseAdminClientMock,
}));

vi.mock("@/lib/supabase/server", () => ({
  createEphemeralAuthClient: createEphemeralAuthClientMock,
  createSupabaseServerClient: createSupabaseServerClientMock,
}));

vi.mock("@/lib/notifications/email-service", () => ({
  sendOtpEmail: sendOtpEmailMock,
}));

vi.mock("@/lib/security/audit-log", () => ({
  writeAuditLog: writeAuditLogMock,
}));

import { POST as logoutPost } from "@/app/api/v1/auth/logout/route";
import { POST as resetPasswordPost } from "@/app/api/v1/auth/reset-password/route";
import { POST as verifyOtpPost } from "@/app/api/v1/auth/verify-otp/route";
import {
  completePasswordRecovery,
  OTP_CHALLENGE_COOKIE,
  registerUser,
  verifyLoginOtp,
} from "@/services/auth/otp-auth-service";

describe("Stage B — Auth Session Revocation (H-1), Reset-Password Rate Limit (H-3) & Email Verification (M-2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getServerEnvMock.mockReturnValue({
      NODE_ENV: "test",
      NEXT_PUBLIC_APP_URL: "https://pingdesk.test",
      OTP_HMAC_SECRET: "a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8",
    });
    enforceRateLimitMock.mockResolvedValue({
      allowed: true,
      remaining: 9,
      limit: 10,
      retryAfterSeconds: 0,
    });
    sendOtpEmailMock.mockResolvedValue({ sent: true });
    writeAuditLogMock.mockResolvedValue(undefined);
  });

  it("M-2: registerUser creates user with email_confirm: false and sends SIGNUP_VERIFY OTP", async () => {
    const createUserMock = vi.fn().mockResolvedValue({
      data: { user: { id: "user-new-1" } },
      error: null,
    });
    const insertChallengeMock = vi.fn().mockResolvedValue({ error: null });

    createSupabaseAdminClientMock.mockReturnValue({
      auth: { admin: { createUser: createUserMock } },
      from: (table: string) => {
        if (table === "profiles") {
          return { upsert: vi.fn().mockResolvedValue({ error: null }) };
        }
        return {
          update: () => ({
            eq: () => ({
              eq: () => ({
                is: () => ({ is: vi.fn().mockResolvedValue({ error: null }) }),
              }),
            }),
          }),
          insert: insertChallengeMock,
        };
      },
    });

    const result = await registerUser({
      fullName: "New User",
      email: "newuser@example.com",
      password: "Password123",
      locale: "en",
      ipAddress: "198.51.100.1",
    });

    expect(createUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "newuser@example.com",
        email_confirm: false,
      }),
    );
    expect(insertChallengeMock).toHaveBeenCalledWith(
      expect.objectContaining({
        purpose: "SIGNUP_VERIFY",
        user_id: "user-new-1",
      }),
    );
    expect(sendOtpEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        purpose: "SIGNUP_VERIFY",
        to: "newuser@example.com",
      }),
    );
    expect(result.challengeId).toBeTruthy();
  });

  it("M-2: verifyLoginOtp confirms email_confirm: true ONLY after atomic OTP consumption succeeds for SIGNUP_VERIFY", async () => {
    const updateUserByIdMock = vi.fn().mockResolvedValue({ error: null });
    const generateLinkMock = vi.fn().mockResolvedValue({
      data: { properties: { hashed_token: "hashed-magic-token" } },
      error: null,
    });
    const verifyOtpServerMock = vi.fn().mockResolvedValue({ error: null });

    createSupabaseAdminClientMock.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            in: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "00000000-0000-4000-8000-000000000099",
                  email: "newuser@example.com",
                  purpose: "SIGNUP_VERIFY",
                },
              }),
            }),
          }),
        }),
      }),
      rpc: vi.fn().mockResolvedValue({
        data: [{ outcome: "VERIFIED", user_id: "user-new-1", attempts_used: 1, max_attempts: 5 }],
        error: null,
      }),
      auth: {
        admin: {
          updateUserById: updateUserByIdMock,
          generateLink: generateLinkMock,
        },
      },
    });
    createSupabaseServerClientMock.mockResolvedValue({
      auth: { verifyOtp: verifyOtpServerMock },
    });

    const out = await verifyLoginOtp({
      challengeId: "00000000-0000-4000-8000-000000000099",
      code: "123456",
      ipAddress: "198.51.100.1",
    });

    expect(out).toEqual({ userId: "user-new-1", purpose: "SIGNUP_VERIFY" });
    expect(updateUserByIdMock).toHaveBeenCalledWith("user-new-1", { email_confirm: true });
    expect(verifyOtpServerMock).toHaveBeenCalledWith({
      token_hash: "hashed-magic-token",
      type: "magiclink",
    });
  });

  it("H-1: completePasswordRecovery revokes ALL sessions via real JWT (never raw user_id) and checks signOut error", async () => {
    const signOutAdminMock = vi.fn().mockResolvedValue({ data: null, error: null });
    const updateUserMock = vi.fn().mockResolvedValue({ error: null });
    const generateLinkMock = vi.fn().mockResolvedValue({
      data: { properties: { hashed_token: "ephemeral-magic-hash" } },
      error: null,
    });

    createSupabaseAdminClientMock.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "00000000-0000-4000-8000-000000000055",
                  email: "victim@example.com",
                  purpose: "PASSWORD_RECOVERY",
                },
              }),
            }),
          }),
        }),
      }),
      rpc: vi.fn().mockResolvedValue({
        data: [{ outcome: "VERIFIED", user_id: "uuid-victim-1" }],
        error: null,
      }),
      auth: {
        admin: {
          updateUserById: updateUserMock,
          generateLink: generateLinkMock,
          signOut: signOutAdminMock,
        },
      },
    });

    createEphemeralAuthClientMock.mockReturnValue({
      auth: {
        verifyOtp: vi.fn().mockResolvedValue({
          data: { session: { access_token: "eyJhbGciOiJIUzI1NiJ9.real-jwt.sig" } },
          error: null,
        }),
      },
    });

    await completePasswordRecovery({
      challengeId: "00000000-0000-4000-8000-000000000055",
      code: "654321",
      newPassword: "NewPassword123",
      ipAddress: "198.51.100.2",
    });

    expect(signOutAdminMock).toHaveBeenCalledWith("eyJhbGciOiJIUzI1NiJ9.real-jwt.sig", "global");
    expect(signOutAdminMock).not.toHaveBeenCalledWith("uuid-victim-1", "global");
  });

  it("H-1: completePasswordRecovery fails loudly if admin.signOut returns an error", async () => {
    createSupabaseAdminClientMock.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "00000000-0000-4000-8000-000000000055",
                  email: "victim@example.com",
                  purpose: "PASSWORD_RECOVERY",
                },
              }),
            }),
          }),
        }),
      }),
      rpc: vi.fn().mockResolvedValue({
        data: [{ outcome: "VERIFIED", user_id: "uuid-victim-1" }],
        error: null,
      }),
      auth: {
        admin: {
          updateUserById: vi.fn().mockResolvedValue({ error: null }),
          generateLink: vi.fn().mockResolvedValue({
            data: { properties: { hashed_token: "ephemeral-magic-hash" } },
            error: null,
          }),
          signOut: vi.fn().mockResolvedValue({
            data: null,
            error: { message: "Auth admin unavailable" },
          }),
        },
      },
    });
    createEphemeralAuthClientMock.mockReturnValue({
      auth: {
        verifyOtp: vi.fn().mockResolvedValue({
          data: { session: { access_token: "eyJ.real.jwt" } },
          error: null,
        }),
      },
    });

    await expect(
      completePasswordRecovery({
        challengeId: "00000000-0000-4000-8000-000000000055",
        code: "654321",
        newPassword: "NewPassword123",
        ipAddress: "198.51.100.2",
      }),
    ).rejects.toThrow(/revoke existing sessions/i);
  });

  it("H-1: /api/v1/auth/logout distinguishes local vs global scope and propagates signOut errors", async () => {
    const signOutMock = vi.fn().mockResolvedValue({ error: null });
    createSupabaseServerClientMock.mockResolvedValue({
      auth: {
        getUser: async () => ({ data: { user: { id: "u-1" } } }),
        signOut: signOutMock,
      },
    });

    const globalReq = new NextRequest("https://pingdesk.test/api/v1/auth/logout?scope=global", {
      method: "POST",
      headers: { origin: "https://pingdesk.test" },
    });
    const resGlobal = await logoutPost(globalReq);
    expect(resGlobal.status).toBe(200);
    expect(signOutMock).toHaveBeenCalledWith({ scope: "global" });

    signOutMock.mockResolvedValueOnce({ error: { message: "Revocation failed" } });
    const failReq = new NextRequest("https://pingdesk.test/api/v1/auth/logout?scope=global", {
      method: "POST",
      headers: { origin: "https://pingdesk.test" },
    });
    const resFail = await logoutPost(failReq);
    expect(resFail.status).toBe(500);
  });

  it("H-3: /api/v1/auth/reset-password enforces IP and challenge rate limits with 429 + Retry-After", async () => {
    enforceRateLimitMock.mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      limit: 10,
      retryAfterSeconds: 120,
    });

    const req = new NextRequest("https://pingdesk.test/api/v1/auth/reset-password", {
      method: "POST",
      headers: {
        origin: "https://pingdesk.test",
        "x-forwarded-for": "203.0.113.77",
      },
      body: JSON.stringify({ code: "123456", newPassword: "Password123" }),
    });

    const res = await resetPasswordPost(req);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("120");
  });

  it("/api/v1/auth/verify-otp redirects returning users directly to their workspace dashboard and new users to /onboarding", async () => {
    const buildAdminMock = (workspaceSlug: string | null) => ({
      rpc: vi.fn().mockResolvedValue({
        data: [
          {
            outcome: "VERIFIED",
            user_id: "user-existing-1",
            attempts_used: 1,
            max_attempts: 5,
          },
        ],
        error: null,
      }),
      auth: {
        admin: {
          generateLink: vi.fn().mockResolvedValue({
            data: { properties: { hashed_token: "hashed-magic-token" } },
            error: null,
          }),
        },
      },
      from: (table: string) => {
        if (table === "auth_otp_challenges") {
          return {
            select: () => ({
              eq: () => ({
                in: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: "00000000-0000-4000-8000-000000000099",
                      email: "ali@example.com",
                      purpose: "LOGIN_OTP",
                    },
                  }),
                }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  order: (col: string) => {
                    if (col !== "joined_at") {
                      return {
                        limit: () => ({
                          maybeSingle: vi.fn().mockResolvedValue({
                            data: null,
                            error: {
                              code: "42703",
                              message: `column workspace_members.${col} does not exist`,
                            },
                          }),
                        }),
                      };
                    }
                    return {
                      limit: () => ({
                        maybeSingle: vi.fn().mockResolvedValue({
                          data: workspaceSlug
                            ? { workspaces: { slug: workspaceSlug, status: "ACTIVE" } }
                            : null,
                          error: null,
                        }),
                      }),
                    };
                  },
                }),
              }),
            }),
          }),
        };
      },
    });

    createSupabaseServerClientMock.mockResolvedValue({
      auth: {
        verifyOtp: vi.fn().mockResolvedValue({ error: null }),
      },
    });

    // Returning user with active workspace -> /w/my-team
    createSupabaseAdminClientMock.mockReturnValue(buildAdminMock("my-team"));
    const returningReq = new NextRequest("https://pingdesk.test/api/v1/auth/verify-otp", {
      method: "POST",
      headers: {
        origin: "https://pingdesk.test",
        cookie: `${OTP_CHALLENGE_COOKIE}=00000000-0000-4000-8000-000000000099`,
      },
      body: JSON.stringify({ code: "123456" }),
    });
    const returningRes = await verifyOtpPost(returningReq);
    expect(returningRes.status).toBe(200);
    const returningJson = (await returningRes.json()) as {
      success: boolean;
      data: { redirectTo: string; workspaceSlug: string | null };
    };
    expect(returningJson.success).toBe(true);
    expect(returningJson.data.workspaceSlug).toBe("my-team");
    expect(returningJson.data.redirectTo).toBe("/w/my-team");

    // Brand-new user with no workspace -> /onboarding
    createSupabaseAdminClientMock.mockReturnValue(buildAdminMock(null));
    const newUserReq = new NextRequest("https://pingdesk.test/api/v1/auth/verify-otp", {
      method: "POST",
      headers: {
        origin: "https://pingdesk.test",
        cookie: `${OTP_CHALLENGE_COOKIE}=00000000-0000-4000-8000-000000000098`,
      },
      body: JSON.stringify({ code: "654321" }),
    });
    const newUserRes = await verifyOtpPost(newUserReq);
    expect(newUserRes.status).toBe(200);
    const newUserJson = (await newUserRes.json()) as {
      success: boolean;
      data: { redirectTo: string; workspaceSlug: string | null };
    };
    expect(newUserJson.success).toBe(true);
    expect(newUserJson.data.workspaceSlug).toBeNull();
    expect(newUserJson.data.redirectTo).toBe("/onboarding");
  });
});
