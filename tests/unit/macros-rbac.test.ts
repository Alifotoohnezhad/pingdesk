import { describe, expect, it } from "vitest";
import { hasSitePermission, type TenantRole } from "@/config/permissions";

describe("Canned Responses (Macros) RBAC permissions", () => {
  it("grants AGENT personal macro management while blocking shared team macros", () => {
    expect(hasSitePermission("AGENT", "macro:manage_personal")).toBe(true);
    expect(hasSitePermission("AGENT", "macro:manage_shared")).toBe(false);
  });

  it("denies VIEWER both personal and shared macro mutations", () => {
    expect(hasSitePermission("VIEWER", "macro:manage_personal")).toBe(false);
    expect(hasSitePermission("VIEWER", "macro:manage_shared")).toBe(false);
  });

  it("grants SUPERVISOR, ADMIN, and OWNER both personal and shared macro management", () => {
    const elevatedRoles: readonly TenantRole[] = ["SUPERVISOR", "ADMIN", "OWNER"];
    for (const role of elevatedRoles) {
      expect(hasSitePermission(role, "macro:manage_personal")).toBe(true);
      expect(hasSitePermission(role, "macro:manage_shared")).toBe(true);
    }
  });
});
