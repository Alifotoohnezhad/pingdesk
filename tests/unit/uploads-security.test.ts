import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ATTACHMENTS_DISABLED_CODE,
  getAttachmentsTemporarilyUnavailableMessage,
} from "@/lib/security/attachment-messages";
import type { TenantContext } from "@/types/domain";

const mockRequireAuthenticatedUser = vi.fn();
const mockRequireTenantPermission = vi.fn();
const mockAssertMutationCsrf = vi.fn();
const mockCreateSignedUrl = vi.fn();
const mockStorageUpload = vi.fn();
const mockStorageRemove = vi.fn();

let mockAttachmentRow: {
  id: string;
  conversation_id: string;
  storage_path: string;
  scan_status: string;
} | null = null;
let mockOutboxInsertError: { message: string } | null = null;
let deletedAttachmentIds: string[] = [];

vi.mock("@/lib/security/server-auth", () => ({
  assertMutationCsrf: (...args: unknown[]) => mockAssertMutationCsrf(...args),
  requireAuthenticatedUser: (...args: unknown[]) => mockRequireAuthenticatedUser(...args),
  requireTenantPermission: (...args: unknown[]) => mockRequireTenantPermission(...args),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from(table: string) {
      const chain = {
        select() {
          return chain;
        },
        eq() {
          return chain;
        },
        async maybeSingle() {
          if (table === "message_attachments") {
            return { data: mockAttachmentRow, error: null };
          }
          return { data: { id: "33333333-3333-4333-8333-333333333333" }, error: null };
        },
      };
      return chain;
    },
  })),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: vi.fn(() => ({
    from(table: string) {
      return {
        select() {
          const chain = {
            eq() {
              return chain;
            },
            async maybeSingle() {
              if (table === "sites") {
                return {
                  data: {
                    id: "22222222-2222-4222-8222-222222222222",
                    status: "ACTIVE",
                    workspaces: { status: "ACTIVE" },
                  },
                  error: null,
                };
              }
              if (table === "conversations") {
                return {
                  data: {
                    id: "33333333-3333-4333-8333-333333333333",
                    assigned_agent_id: "44444444-4444-4444-8444-444444444444",
                    status: "OPEN",
                  },
                  error: null,
                };
              }
              return { data: null, error: null };
            },
          };
          return chain;
        },
        insert() {
          if (table === "message_attachments") {
            return {
              select() {
                return {
                  async single() {
                    return {
                      data: {
                        id: "55555555-5555-4555-8555-555555555555",
                        storage_path:
                          "11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333/obj.png",
                        safe_file_name: "pic.png",
                        detected_mime: "image/png",
                        byte_size: 10,
                        scan_status: "PENDING_SCAN",
                      },
                      error: null,
                    };
                  },
                };
              },
            };
          }
          if (table === "outbox_events") {
            return Promise.resolve({ data: null, error: mockOutboxInsertError });
          }
          return Promise.resolve({ data: null, error: null });
        },
        delete() {
          const chain = {
            eq(col: string, val: string) {
              if (table === "message_attachments" && col === "id") {
                deletedAttachmentIds.push(val);
              }
              return chain;
            },
            then(resolve: (res: { error: null }) => void) {
              resolve({ error: null });
            },
          };
          return chain;
        },
      };
    },
    storage: {
      from() {
        return {
          createSignedUrl: (...args: unknown[]) => mockCreateSignedUrl(...args),
          upload: (...args: unknown[]) => mockStorageUpload(...args),
          remove: (...args: unknown[]) => mockStorageRemove(...args),
        };
      },
    },
  })),
}));

import { POST as avatarPost } from "@/app/api/v1/settings/profile/avatar/route";
import { GET, POST } from "@/app/api/v1/uploads/route";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const SITE_ID = "22222222-2222-4222-8222-222222222222";
const CONV_ID = "33333333-3333-4333-8333-333333333333";
const ATT_ID = "55555555-5555-4555-8555-555555555555";
const USER_ID = "44444444-4444-4444-8444-444444444444";

const CTX: TenantContext = {
  userId: USER_ID,
  workspaceId: WS_ID,
  workspaceRole: "SUPERVISOR",
  siteId: SITE_ID,
  siteRole: "SUPERVISOR",
};

describe("Attachment Upload & Fail-Closed Download Security", () => {
  const prevAvEnabled = process.env.ATTACHMENTS_ANTIVIRUS_ENABLED;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.ATTACHMENTS_ANTIVIRUS_ENABLED;
    mockAssertMutationCsrf.mockReturnValue(undefined);
    mockRequireAuthenticatedUser.mockResolvedValue({
      userId: USER_ID,
      email: "agent@pingdesk.test",
    });
    mockRequireTenantPermission.mockResolvedValue(CTX);
    mockCreateSignedUrl.mockResolvedValue({
      data: { signedUrl: "https://storage.example/signed?token=abc" },
      error: null,
    });
    mockStorageUpload.mockResolvedValue({ error: null });
    mockStorageRemove.mockResolvedValue({ data: [], error: null });
    mockOutboxInsertError = null;
    deletedAttachmentIds = [];
  });

  afterEach(() => {
    if (prevAvEnabled === undefined) delete process.env.ATTACHMENTS_ANTIVIRUS_ENABLED;
    else process.env.ATTACHMENTS_ANTIVIRUS_ENABLED = prevAvEnabled;
  });

  it("disables new attachment uploads by default with HTTP 503 ATTACHMENTS_DISABLED and never touches Storage", async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
    const form = new FormData();
    form.set("workspaceId", WS_ID);
    form.set("siteId", SITE_ID);
    form.set("conversationId", CONV_ID);
    form.set("file", new File([pngBytes], "pic.png", { type: "image/png" }));

    const req = new NextRequest("https://app.pingdesk.test/api/v1/uploads", {
      method: "POST",
      body: form,
    });

    const res = await POST(req);
    const json = (await res.json()) as {
      success: boolean;
      error?: { code?: string; message?: string };
    };
    expect(res.status).toBe(503);
    expect(json.success).toBe(false);
    expect(json.error?.code).toBe(ATTACHMENTS_DISABLED_CODE);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(mockStorageUpload).not.toHaveBeenCalled();
  });

  it("blocks alternative avatar upload route with HTTP 503 ATTACHMENTS_DISABLED when antivirus gate is off", async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
    const form = new FormData();
    form.set("file", new File([pngBytes], "avatar.png", { type: "image/png" }));

    const req = new NextRequest("https://app.pingdesk.test/api/v1/settings/profile/avatar", {
      method: "POST",
      body: form,
    });

    const res = await avatarPost(req);
    const json = (await res.json()) as { success: boolean; error?: { code?: string } };
    expect(res.status).toBe(503);
    expect(json.success).toBe(false);
    expect(json.error?.code).toBe(ATTACHMENTS_DISABLED_CODE);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(mockStorageUpload).not.toHaveBeenCalled();
  });

  it("denies downloading even CLEAN-labeled rows with 503 ATTACHMENTS_DISABLED while real antivirus gate is off", async () => {
    mockAttachmentRow = {
      id: ATT_ID,
      conversation_id: CONV_ID,
      storage_path: `${WS_ID}/${SITE_ID}/${CONV_ID}/file.png`,
      scan_status: "CLEAN",
    };

    const req = new NextRequest(
      `https://app.pingdesk.test/api/v1/uploads?workspaceId=${WS_ID}&siteId=${SITE_ID}&attachmentId=${ATT_ID}`,
    );
    const res = await GET(req);
    const json = (await res.json()) as { success: boolean; error?: { code?: string } };
    expect(res.status).toBe(503);
    expect(json.error?.code).toBe(ATTACHMENTS_DISABLED_CODE);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(mockCreateSignedUrl).not.toHaveBeenCalled();
  });

  it("provides clear Persian and English temporarily-unavailable attachment notices", () => {
    const faMsg = getAttachmentsTemporarilyUnavailableMessage("fa");
    const enMsg = getAttachmentsTemporarilyUnavailableMessage("en");
    expect(faMsg).toContain("موقت");
    expect(faMsg).toContain("آنتی‌ویروس");
    expect(enMsg.toLowerCase()).toContain("temporarily unavailable");
    expect(enMsg.toLowerCase()).toContain("antivirus");
  });

  it("blocks download of PENDING_SCAN attachments (409) and never issues a Signed URL", async () => {
    mockAttachmentRow = {
      id: ATT_ID,
      conversation_id: CONV_ID,
      storage_path: `${WS_ID}/${SITE_ID}/${CONV_ID}/file.png`,
      scan_status: "PENDING_SCAN",
    };

    const req = new NextRequest(
      `https://app.pingdesk.test/api/v1/uploads?workspaceId=${WS_ID}&siteId=${SITE_ID}&attachmentId=${ATT_ID}`,
    );
    const res = await GET(req);
    expect(res.status).toBe(409);
    expect(mockCreateSignedUrl).not.toHaveBeenCalled();
  });

  it("blocks download of INFECTED and FAILED attachments (403) and never issues a Signed URL", async () => {
    for (const status of ["INFECTED", "FAILED"]) {
      mockCreateSignedUrl.mockClear();
      mockAttachmentRow = {
        id: ATT_ID,
        conversation_id: CONV_ID,
        storage_path: `${WS_ID}/${SITE_ID}/${CONV_ID}/file.png`,
        scan_status: status,
      };
      const req = new NextRequest(
        `https://app.pingdesk.test/api/v1/uploads?workspaceId=${WS_ID}&siteId=${SITE_ID}&attachmentId=${ATT_ID}`,
      );
      const res = await GET(req);
      expect(res.status).toBe(403);
      expect(mockCreateSignedUrl).not.toHaveBeenCalled();
    }
  });

  it("issues short-lived Signed URL ONLY when antivirus gate is enabled AND attachment scan_status is CLEAN", async () => {
    process.env.ATTACHMENTS_ANTIVIRUS_ENABLED = "true";
    mockAttachmentRow = {
      id: ATT_ID,
      conversation_id: CONV_ID,
      storage_path: `${WS_ID}/${SITE_ID}/${CONV_ID}/file.png`,
      scan_status: "CLEAN",
    };

    const req = new NextRequest(
      `https://app.pingdesk.test/api/v1/uploads?workspaceId=${WS_ID}&siteId=${SITE_ID}&attachmentId=${ATT_ID}`,
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(mockCreateSignedUrl).toHaveBeenCalledWith(`${WS_ID}/${SITE_ID}/${CONV_ID}/file.png`, 60);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("rolls back both Storage object and DB attachment row if outbox scan enqueue fails (when gate enabled)", async () => {
    process.env.ATTACHMENTS_ANTIVIRUS_ENABLED = "true";
    mockOutboxInsertError = { message: "outbox insert failure" };

    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
    const form = new FormData();
    form.set("workspaceId", WS_ID);
    form.set("siteId", SITE_ID);
    form.set("conversationId", CONV_ID);
    form.set("file", new File([pngBytes], "pic.png", { type: "image/png" }));

    const req = new NextRequest("https://app.pingdesk.test/api/v1/uploads", {
      method: "POST",
      body: form,
    });

    const res = await POST(req);
    expect(res.status).toBe(500);
    expect(deletedAttachmentIds).toEqual([ATT_ID]);
    expect(mockStorageRemove).toHaveBeenCalledTimes(1);
  });
});
