import { describe, expect, it } from "vitest";
import {
  assertPermission,
  canManageTargetRole,
  hasPermission,
  hasSitePermission,
  hasWorkspacePermission,
  ROLES,
  type TenantRole,
} from "@/config/permissions";
import {
  CONVERSATION_STATUSES,
  isAllowedStatusTransition,
  type ConversationStatus,
} from "@/types/domain";
import { AppError } from "@/lib/errors/app-error";

describe("Dual-Level RBAC Permissions & Hierarchy (All 5 Roles)", () => {
  it("enforces deny-by-default for null or undefined roles and throws 403 via assertPermission", () => {
    expect(hasPermission(null, "conversation:read_assigned")).toBe(false);
    expect(hasPermission(undefined, "analytics:read")).toBe(false);
    expect(() => assertPermission("VIEWER", "conversation:reply")).toThrow(AppError);
    try {
      assertPermission("AGENT", "studio:publish");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(403);
      expect((err as AppError).code).toBe("FORBIDDEN");
    }
  });

  it("strictly separates workspace-level permissions from site-level permissions", () => {
    expect(hasWorkspacePermission("OWNER", "billing:manage")).toBe(true);
    expect(hasWorkspacePermission("OWNER", "workspace:manage")).toBe(true);
    expect(hasWorkspacePermission("ADMIN", "billing:manage")).toBe(false);
    expect(hasWorkspacePermission("ADMIN", "workspace:manage")).toBe(false);
    expect(hasWorkspacePermission("ADMIN", "site:create")).toBe(true);
    expect(hasWorkspacePermission("SUPERVISOR", "team:manage")).toBe(false);
    expect(hasWorkspacePermission("AGENT", "audit:read")).toBe(false);
    expect(hasWorkspacePermission("VIEWER", "billing:read")).toBe(false);

    expect(hasSitePermission("ADMIN", "studio:publish")).toBe(true);
    expect(hasSitePermission("SUPERVISOR", "studio:publish")).toBe(false);
    expect(hasSitePermission("SUPERVISOR", "conversation:archive")).toBe(true);
    expect(hasSitePermission("AGENT", "conversation:archive")).toBe(false);
    expect(hasSitePermission("AGENT", "conversation:internal_note")).toBe(true);
    expect(hasSitePermission("VIEWER", "conversation:internal_note")).toBe(false);
    expect(hasSitePermission("VIEWER", "conversation:reply")).toBe(false);
    expect(hasSitePermission("VIEWER", "analytics:read")).toBe(true);
  });

  it("prevents privilege escalation across all role pairs in canManageTargetRole", () => {
    // Only OWNER can manage OWNER or ADMIN
    expect(canManageTargetRole("OWNER", "OWNER")).toBe(true);
    expect(canManageTargetRole("OWNER", "ADMIN")).toBe(true);
    expect(canManageTargetRole("ADMIN", "OWNER")).toBe(false);
    expect(canManageTargetRole("ADMIN", "ADMIN")).toBe(false);
    expect(canManageTargetRole("ADMIN", "SUPERVISOR")).toBe(true);
    expect(canManageTargetRole("ADMIN", "AGENT")).toBe(true);
    expect(canManageTargetRole("ADMIN", "VIEWER")).toBe(true);

    // SUPERVISOR, AGENT, VIEWER cannot manage any role
    const nonManagers: readonly TenantRole[] = ["SUPERVISOR", "AGENT", "VIEWER"];
    for (const actor of nonManagers) {
      for (const target of ROLES) {
        expect(canManageTargetRole(actor, target)).toBe(false);
      }
    }
  });

  it("blocks VIEWER from EVERY conversation status transition (exhaustive negative test)", () => {
    for (const from of CONVERSATION_STATUSES) {
      for (const to of CONVERSATION_STATUSES) {
        expect(isAllowedStatusTransition(from, to, "VIEWER")).toBe(false);
      }
    }
  });

  it("enforces exact allowed & prohibited transitions for AGENT, SUPERVISOR, ADMIN, OWNER", () => {
    // Self-transitions are always prohibited
    for (const role of ROLES) {
      for (const status of CONVERSATION_STATUSES) {
        expect(isAllowedStatusTransition(status, status, role)).toBe(false);
      }
    }

    // AGENT allowed transitions
    expect(isAllowedStatusTransition("OPEN", "PENDING", "AGENT")).toBe(true);
    expect(isAllowedStatusTransition("OPEN", "RESOLVED", "AGENT")).toBe(true);
    expect(isAllowedStatusTransition("PENDING", "OPEN", "AGENT")).toBe(true);
    expect(isAllowedStatusTransition("PENDING", "RESOLVED", "AGENT")).toBe(true);
    expect(isAllowedStatusTransition("RESOLVED", "OPEN", "AGENT")).toBe(true);

    // AGENT prohibited transitions (cannot archive or unarchive, cannot skip OPEN -> ARCHIVED)
    const prohibitedForAgent: ReadonlyArray<readonly [ConversationStatus, ConversationStatus]> = [
      ["OPEN", "ARCHIVED"],
      ["PENDING", "ARCHIVED"],
      ["RESOLVED", "PENDING"],
      ["RESOLVED", "ARCHIVED"],
      ["ARCHIVED", "OPEN"],
      ["ARCHIVED", "PENDING"],
      ["ARCHIVED", "RESOLVED"],
    ];
    for (const [from, to] of prohibitedForAgent) {
      expect(isAllowedStatusTransition(from, to, "AGENT")).toBe(false);
    }

    // SUPERVISOR / ADMIN / OWNER can archive RESOLVED and reopen ARCHIVED -> OPEN, but NOT OPEN -> ARCHIVED directly
    for (const manager of ["SUPERVISOR", "ADMIN", "OWNER"] as const) {
      expect(isAllowedStatusTransition("RESOLVED", "ARCHIVED", manager)).toBe(true);
      expect(isAllowedStatusTransition("ARCHIVED", "OPEN", manager)).toBe(true);
      expect(isAllowedStatusTransition("OPEN", "ARCHIVED", manager)).toBe(false);
      expect(isAllowedStatusTransition("ARCHIVED", "RESOLVED", manager)).toBe(false);
    }
  });
});
