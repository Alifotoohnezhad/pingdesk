import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  enforceRateLimitMock,
  createSupabaseAdminClientMock,
  createSupabaseServerClientMock,
  requireAuthenticatedUserMock,
  requireTenantPermissionMock,
  getServerEnvMock,
} = vi.hoisted(() => ({
  enforceRateLimitMock: vi.fn(),
  createSupabaseAdminClientMock: vi.fn(),
  createSupabaseServerClientMock: vi.fn(),
  requireAuthenticatedUserMock: vi.fn(),
  requireTenantPermissionMock: vi.fn(),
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
  createSupabaseServerClient: createSupabaseServerClientMock,
}));

vi.mock("@/lib/security/server-auth", async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    assertMutationCsrf: vi.fn(),
    requireAuthenticatedUser: requireAuthenticatedUserMock,
    requireTenantPermission: requireTenantPermissionMock,
  };
});

import {
  GET as inspectInviteGet,
  POST as acceptInvitePost,
} from "@/app/api/v1/team/invitations/accept/route";
import { POST as uploadPost } from "@/app/api/v1/uploads/route";
import { GET as workerGet, POST as workerPost } from "@/app/api/v1/worker/outbox/route";

describe("Stage C & D — Cron (H-5), Uploads Rate Limit (H-3) & Invitations Acceptance (C-2)", () => {
  const prevAvEnabled = process.env.ATTACHMENTS_ANTIVIRUS_ENABLED;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.ATTACHMENTS_ANTIVIRUS_ENABLED;
    getServerEnvMock.mockReturnValue({
      NODE_ENV: "test",
      NEXT_PUBLIC_APP_URL: "https://pingdesk.test",
      WORKER_CRON_SECRET: "cron_secret_0123456789abcdef0123456789abcdef",
    });
    enforceRateLimitMock.mockResolvedValue({
      allowed: true,
      remaining: 59,
      limit: 60,
      retryAfterSeconds: 0,
    });
  });

  afterEach(() => {
    if (prevAvEnabled === undefined) delete process.env.ATTACHMENTS_ANTIVIRUS_ENABLED;
    else process.env.ATTACHMENTS_ANTIVIRUS_ENABLED = prevAvEnabled;
  });

  it("H-5: vercel.json omits Hobby-incompatible per-minute crons and GitHub Actions schedules Outbox Worker securely", () => {
    const raw = fs.readFileSync(path.resolve(process.cwd(), "vercel.json"), "utf8");
    const parsed = JSON.parse(raw) as { crons?: Array<{ path: string; schedule: string }> };
    expect(parsed.crons).toBeUndefined();
    expect(raw).not.toMatch(/secret|bearer|token/i);

    const workflowPath = path.resolve(process.cwd(), ".github/workflows/outbox-worker-cron.yml");
    const workflow = fs.readFileSync(workflowPath, "utf8");
    expect(workflow).toContain("*/5 * * * *");
    expect(workflow).toContain("workflow_dispatch:");
    expect(workflow).toContain("cancel-in-progress: false");
    expect(workflow).toContain("secrets.PINGDESK_APP_URL");
    expect(workflow).toContain("secrets.WORKER_CRON_SECRET");
    expect(workflow).toContain("Authorization: Bearer");
    expect(workflow).toContain("/api/v1/worker/outbox");
    expect(workflow).not.toMatch(/\?(secret|token|cron_secret)=/i);
  });

  it("H-5: Outbox worker accepts GET & POST only with valid Bearer secret and rejects query secrets even with Bearer header", async () => {
    createSupabaseAdminClientMock.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
    });

    const noAuth = await workerGet(new NextRequest("https://pingdesk.test/api/v1/worker/outbox"));
    expect(noAuth.status).toBe(401);

    const querySecret = await workerGet(
      new NextRequest(
        "https://pingdesk.test/api/v1/worker/outbox?secret=cron_secret_0123456789abcdef0123456789abcdef",
      ),
    );
    expect(querySecret.status).toBe(401);

    const querySecretWithBearer = await workerPost(
      new NextRequest(
        "https://pingdesk.test/api/v1/worker/outbox?secret=cron_secret_0123456789abcdef0123456789abcdef",
        {
          method: "POST",
          headers: {
            authorization: "Bearer cron_secret_0123456789abcdef0123456789abcdef",
          },
        },
      ),
    );
    expect(querySecretWithBearer.status).toBe(401);

    const wrongSecret = await workerPost(
      new NextRequest("https://pingdesk.test/api/v1/worker/outbox", {
        method: "POST",
        headers: { authorization: "Bearer wrong_secret" },
      }),
    );
    expect(wrongSecret.status).toBe(401);

    const validCronGet = await workerGet(
      new NextRequest("https://pingdesk.test/api/v1/worker/outbox", {
        headers: {
          authorization: "Bearer cron_secret_0123456789abcdef0123456789abcdef",
        },
      }),
    );
    expect(validCronGet.status).toBe(200);
    expect(validCronGet.headers.get("cache-control")).toContain("no-store");

    const validCronPost = await workerPost(
      new NextRequest("https://pingdesk.test/api/v1/worker/outbox", {
        method: "POST",
        headers: {
          authorization: "Bearer cron_secret_0123456789abcdef0123456789abcdef",
        },
      }),
    );
    expect(validCronPost.status).toBe(200);
    expect(validCronPost.headers.get("cache-control")).toContain("no-store");
  });

  it("H-3: POST /api/v1/uploads enforces UPLOAD_TENANT rate limit with 429 + Retry-After when antivirus gate is enabled", async () => {
    process.env.ATTACHMENTS_ANTIVIRUS_ENABLED = "true";
    requireAuthenticatedUserMock.mockResolvedValue({ userId: "user-1", email: "agent@test.dev" });
    requireTenantPermissionMock.mockResolvedValue({
      userId: "user-1",
      workspaceId: "ws-1",
      siteId: "site-1",
      workspaceRole: "AGENT",
      siteRole: "AGENT",
    });
    enforceRateLimitMock.mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      limit: 60,
      retryAfterSeconds: 88,
    });

    const fd = new FormData();
    fd.append("workspaceId", "10000000-0000-4000-8000-000000000001");
    fd.append("siteId", "20000000-0000-4000-8000-000000000001");
    fd.append("conversationId", "50000000-0000-4000-8000-000000000001");
    fd.append(
      "file",
      new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "a.png", { type: "image/png" }),
    );

    const req = new NextRequest("https://pingdesk.test/api/v1/uploads", {
      method: "POST",
      body: fd,
    });

    const res = await uploadPost(req);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("88");
    expect(enforceRateLimitMock).toHaveBeenCalledWith(
      expect.objectContaining({ scope: "upload:tenant" }),
      "ws-1:site-1",
    );
  });

  it("C-2: Invitation inspect rejects random tokens (404) and accept handles replay (409) & mismatch (403)", async () => {
    createSupabaseAdminClientMock.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({
        data: [{ status: "NOT_FOUND" }],
        error: null,
      }),
    });

    const inspectRes = await inspectInviteGet(
      new NextRequest(
        "https://pingdesk.test/api/v1/team/invitations/accept?token=random_nonexistent_token_123456",
      ),
    );
    expect(inspectRes.status).toBe(404);

    requireAuthenticatedUserMock.mockResolvedValue({ userId: "u-1", email: "user@example.com" });
    const rpcMock = vi.fn();
    createSupabaseServerClientMock.mockResolvedValue({ rpc: rpcMock });

    rpcMock.mockResolvedValueOnce({
      data: [{ outcome: "ALREADY_ACCEPTED" }],
      error: null,
    });
    const replayRes = await acceptInvitePost(
      new NextRequest("https://pingdesk.test/api/v1/team/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token: "valid_length_replayed_token_123456" }),
      }),
    );
    expect(replayRes.status).toBe(409);

    rpcMock.mockResolvedValueOnce({
      data: [{ outcome: "EMAIL_MISMATCH" }],
      error: null,
    });
    const mismatchRes = await acceptInvitePost(
      new NextRequest("https://pingdesk.test/api/v1/team/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token: "valid_length_mismatch_token_123456" }),
      }),
    );
    expect(mismatchRes.status).toBe(403);

    rpcMock.mockResolvedValueOnce({
      data: [
        {
          outcome: "ACCEPTED",
          workspace_id: "ws-1",
          workspace_slug: "acme",
          site_id: "site-1",
          role: "AGENT",
        },
      ],
      error: null,
    });
    const okRes = await acceptInvitePost(
      new NextRequest("https://pingdesk.test/api/v1/team/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token: "valid_length_fresh_token_12345678" }),
      }),
    );
    expect(okRes.status).toBe(200);
  });
});
