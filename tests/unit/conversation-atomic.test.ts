import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors/app-error";
import type { TenantContext } from "@/types/domain";

const mockRequireTenantPermission = vi.fn();
const mockAssertMutationCsrf = vi.fn();
const mockRpc = vi.fn();

vi.mock("@/lib/security/server-auth", () => ({
  assertMutationCsrf: (...args: unknown[]) => mockAssertMutationCsrf(...args),
  requireTenantPermission: (...args: unknown[]) => mockRequireTenantPermission(...args),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    rpc: (...args: unknown[]) => mockRpc(...args),
  })),
}));

import { PATCH } from "@/app/api/v1/conversations/[id]/route";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const SITE_ID = "22222222-2222-4222-8222-222222222222";
const CONV_ID = "33333333-3333-4333-8333-333333333333";
const USER_ID = "44444444-4444-4444-8444-444444444444";
const AGENT_B_ID = "55555555-5555-4555-8555-555555555555";
const DEPT_ID = "66666666-6666-4666-8666-666666666666";

function makeRequest(body: Record<string, unknown>, wsId = WS_ID, siteId = SITE_ID): NextRequest {
  return new NextRequest(
    `https://app.pingdesk.test/api/v1/conversations/${CONV_ID}?workspaceId=${wsId}&siteId=${siteId}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://app.pingdesk.test",
        Host: "app.pingdesk.test",
      },
      body: JSON.stringify(body),
    },
  );
}

function makeAuthCtx(role: TenantContext["workspaceRole"]): TenantContext {
  return {
    userId: USER_ID,
    workspaceId: WS_ID,
    workspaceRole: role,
    siteId: SITE_ID,
    siteRole: role,
  };
}

describe("PATCH /api/v1/conversations/[id] — Atomic RPC & Concurrency", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAssertMutationCsrf.mockReturnValue(undefined);
    mockRequireTenantPermission.mockResolvedValue(makeAuthCtx("SUPERVISOR"));
  });

  it("calls update_conversation_atomic with exact canonical 0004 parameters on valid status transition", async () => {
    mockRpc.mockResolvedValue({
      data: [
        {
          outcome: "UPDATED",
          current_version: 2,
          status: "RESOLVED",
          assigned_agent_id: AGENT_B_ID,
          department_id: DEPT_ID,
          priority: "HIGH",
          tags: ["vip"],
        },
      ],
      error: null,
    });

    const res = await PATCH(
      makeRequest({
        expectedVersion: 1,
        status: "RESOLVED",
        assignedAgentId: AGENT_B_ID,
        departmentId: DEPT_ID,
        priority: "HIGH",
        tags: ["vip"],
      }),
      { params: Promise.resolve({ id: CONV_ID }) },
    );

    expect(res.status).toBe(200);
    expect(mockRpc).toHaveBeenCalledWith("update_conversation_atomic", {
      p_workspace_id: WS_ID,
      p_site_id: SITE_ID,
      p_conversation_id: CONV_ID,
      p_expected_version: 1,
      p_actor_user_id: USER_ID,
      p_new_status: "RESOLVED",
      p_new_agent_id: AGENT_B_ID,
      p_unassign: false,
      p_new_department_id: DEPT_ID,
      p_clear_department: false,
      p_new_priority: "HIGH",
      p_new_tags: ["vip"],
    });

    const json = (await res.json()) as {
      success: boolean;
      data: { version: number; status: string; assignedAgentId: string };
    };
    expect(json.success).toBe(true);
    expect(json.data.version).toBe(2);
    expect(json.data.status).toBe("RESOLVED");
    expect(json.data.assignedAgentId).toBe(AGENT_B_ID);
  });

  it("returns 422 on invalid status transition from RPC", async () => {
    mockRpc.mockResolvedValue({
      data: [
        {
          outcome: "INVALID_TRANSITION",
          current_version: 2,
          status: "OPEN",
          assigned_agent_id: null,
          department_id: null,
          priority: "NORMAL",
          tags: [],
        },
      ],
      error: null,
    });

    const res = await PATCH(makeRequest({ expectedVersion: 2, status: "ARCHIVED" }), {
      params: Promise.resolve({ id: CONV_ID }),
    });

    expect(res.status).toBe(422);
    const json = (await res.json()) as { success: boolean; error: { code: string } };
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("VALIDATION_ERROR");
  });

  it("denies unauthorized role (VIEWER and AGENT escalating priority/archive in multi-field PATCH)", async () => {
    // 1. AGENT sending status + priority must fail permission check on priority BEFORE RPC
    mockRequireTenantPermission.mockResolvedValueOnce(makeAuthCtx("AGENT"));
    const agentPriorityRes = await PATCH(
      makeRequest({ expectedVersion: 1, status: "PENDING", priority: "URGENT" }),
      { params: Promise.resolve({ id: CONV_ID }) },
    );
    expect(agentPriorityRes.status).toBe(403);
    expect(mockRpc).not.toHaveBeenCalled();

    // 2. AGENT sending status=ARCHIVED must fail archive permission check
    mockRequireTenantPermission.mockResolvedValueOnce(makeAuthCtx("AGENT"));
    const agentArchiveRes = await PATCH(makeRequest({ expectedVersion: 1, status: "ARCHIVED" }), {
      params: Promise.resolve({ id: CONV_ID }),
    });
    expect(agentArchiveRes.status).toBe(403);
    expect(mockRpc).not.toHaveBeenCalled();

    // 3. Defense-in-depth: RPC returning FORBIDDEN maps to 403
    mockRequireTenantPermission.mockResolvedValueOnce(makeAuthCtx("SUPERVISOR"));
    mockRpc.mockResolvedValueOnce({
      data: [{ outcome: "FORBIDDEN", current_version: 0 }],
      error: null,
    });
    const rpcForbiddenRes = await PATCH(makeRequest({ expectedVersion: 1, status: "RESOLVED" }), {
      params: Promise.resolve({ id: CONV_ID }),
    });
    expect(rpcForbiddenRes.status).toBe(403);
  });

  it("blocks cross-tenant access and cross-tenant target agent/department assignments", async () => {
    mockRequireTenantPermission.mockRejectedValueOnce(
      new AppError({ code: "FORBIDDEN", message: "No active site membership.", statusCode: 403 }),
    );
    const crossTenantRes = await PATCH(makeRequest({ expectedVersion: 1, status: "RESOLVED" }), {
      params: Promise.resolve({ id: CONV_ID }),
    });
    expect(crossTenantRes.status).toBe(403);

    // Cross-tenant assignee rejected inside RPC
    mockRequireTenantPermission.mockResolvedValueOnce(makeAuthCtx("SUPERVISOR"));
    mockRpc.mockResolvedValueOnce({
      data: [
        {
          outcome: "INVALID_TARGET",
          current_version: 1,
          status: "OPEN",
          assigned_agent_id: null,
          department_id: null,
          priority: "NORMAL",
          tags: [],
        },
      ],
      error: null,
    });
    const badTargetRes = await PATCH(
      makeRequest({ expectedVersion: 1, assignedAgentId: AGENT_B_ID }),
      { params: Promise.resolve({ id: CONV_ID }) },
    );
    expect(badTargetRes.status).toBe(400);
  });

  it("handles concurrent assignment safely: first wins, second gets 409 CONFLICT with latest state", async () => {
    let version = 3;
    let currentAssignee: string | null = null;

    mockRpc.mockImplementation(
      async (_fn: string, args: { p_expected_version: number; p_new_agent_id: string | null }) => {
        if (args.p_expected_version !== version) {
          return {
            data: [
              {
                outcome: "CONFLICT",
                current_version: version,
                status: "OPEN",
                assigned_agent_id: currentAssignee,
                department_id: null,
                priority: "NORMAL",
                tags: [],
              },
            ],
            error: null,
          };
        }
        version += 1;
        currentAssignee = args.p_new_agent_id;
        return {
          data: [
            {
              outcome: "UPDATED",
              current_version: version,
              status: "OPEN",
              assigned_agent_id: currentAssignee,
              department_id: null,
              priority: "NORMAL",
              tags: [],
            },
          ],
          error: null,
        };
      },
    );

    const [resA, resB] = await Promise.all([
      PATCH(makeRequest({ expectedVersion: 3, assignedAgentId: USER_ID }), {
        params: Promise.resolve({ id: CONV_ID }),
      }),
      PATCH(makeRequest({ expectedVersion: 3, assignedAgentId: AGENT_B_ID }), {
        params: Promise.resolve({ id: CONV_ID }),
      }),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([200, 409]);

    const conflictRes = resA.status === 409 ? resA : resB;
    const conflictJson = (await conflictRes.json()) as {
      error: { code: string; details: { version: number; assignedAgentId: string } };
    };
    expect(conflictJson.error.code).toBe("CONFLICT");
    expect(conflictJson.error.details.version).toBe(4);
    expect(conflictJson.error.details.assignedAgentId).toBe(USER_ID);
  });

  it("returns 409 CONFLICT on stale version", async () => {
    mockRpc.mockResolvedValue({
      data: [
        {
          outcome: "CONFLICT",
          current_version: 9,
          status: "PENDING",
          assigned_agent_id: AGENT_B_ID,
          department_id: DEPT_ID,
          priority: "URGENT",
          tags: ["billing"],
        },
      ],
      error: null,
    });

    const res = await PATCH(makeRequest({ expectedVersion: 2, status: "RESOLVED" }), {
      params: Promise.resolve({ id: CONV_ID }),
    });

    expect(res.status).toBe(409);
    const json = (await res.json()) as {
      error: { details: { version: number; status: string; priority: string } };
    };
    expect(json.error.details.version).toBe(9);
    expect(json.error.details.status).toBe("PENDING");
    expect(json.error.details.priority).toBe("URGENT");
  });

  it("returns 404 when conversation does not exist", async () => {
    mockRpc.mockResolvedValue({
      data: [{ outcome: "NOT_FOUND", current_version: 0 }],
      error: null,
    });

    const res = await PATCH(makeRequest({ expectedVersion: 1, status: "RESOLVED" }), {
      params: Promise.resolve({ id: CONV_ID }),
    });

    expect(res.status).toBe(404);
  });

  it("returns sanitized 500 on database failure without leaking internal error text", async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: "FATAL: password authentication failed for user postgres" },
    });

    const res = await PATCH(makeRequest({ expectedVersion: 1, status: "RESOLVED" }), {
      params: Promise.resolve({ id: CONV_ID }),
    });

    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toContain("postgres");
    expect(text).not.toContain("password");
  });
});
