import { describe, expect, it } from "vitest";
import {
  inviteMemberDtoSchema,
  loginDtoSchema,
  registerDtoSchema,
  sendMessageDtoSchema,
  updateConversationDtoSchema,
  widgetConfigDtoSchema,
} from "@/lib/validation/schemas";

describe("Strict Zod DTO Validation (Anti-Mass Assignment)", () => {
  it("rejects unknown extra fields (mass assignment protection)", () => {
    const res = loginDtoSchema.safeParse({
      email: "user@example.com",
      password: "Password123",
      role: "OWNER",
    });
    expect(res.success).toBe(false);
  });

  it("enforces strong password rules during registration", () => {
    expect(
      registerDtoSchema.safeParse({
        fullName: "Ali",
        email: "ali@example.com",
        password: "onlyletters",
      }).success,
    ).toBe(false);

    expect(
      registerDtoSchema.safeParse({
        fullName: "Ali Fotoohi",
        email: "ali@example.com",
        password: "Password123",
      }).success,
    ).toBe(true);
  });

  it("prevents inviting someone directly as OWNER", () => {
    const res = inviteMemberDtoSchema.safeParse({
      workspaceId: "00000000-0000-4000-8000-000000000001",
      siteId: "00000000-0000-4000-8000-000000000002",
      email: "attacker@example.com",
      role: "OWNER",
    });
    expect(res.success).toBe(false);
  });

  it("requires UUID idempotencyKey for messages and positive expectedVersion for conversation updates", () => {
    expect(
      sendMessageDtoSchema.safeParse({
        content: "Hello",
        idempotencyKey: "not-a-uuid",
      }).success,
    ).toBe(false);

    expect(
      updateConversationDtoSchema.safeParse({
        expectedVersion: 0,
        status: "RESOLVED",
      }).success,
    ).toBe(false);
  });

  it("validates Widget Studio DTO bounds strictly", () => {
    const valid = widgetConfigDtoSchema.safeParse({
      brandHex: "#4F46E5",
      opacity: 90,
      widgetTheme: "dark",
      launcherStyle: "pill",
      position: "end",
      headerTitle: "Support",
      welcomeMessage: "Hi there!",
      enableDeptRouting: true,
      enableOfflineForm: true,
      enableAttachments: true,
      enableTeamAvatars: true,
      showBranding: true,
    });
    expect(valid.success).toBe(true);

    const badOpacity = widgetConfigDtoSchema.safeParse({
      brandHex: "#4F46E5",
      opacity: 5,
      widgetTheme: "dark",
      launcherStyle: "pill",
      position: "end",
      headerTitle: "Support",
      welcomeMessage: "Hi there!",
      enableDeptRouting: true,
      enableOfflineForm: true,
      enableAttachments: true,
      enableTeamAvatars: true,
      showBranding: true,
    });
    expect(badOpacity.success).toBe(false);
  });
});
