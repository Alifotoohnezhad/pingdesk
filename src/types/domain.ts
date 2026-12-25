import type { TenantRole } from "@/config/permissions";

export type Locale = "fa" | "en";
export type ThemeMode = "dark" | "light";

/**
 * Unified 4-state Conversation Lifecycle (reopening is recorded as an event in conversation_events).
 */
export const CONVERSATION_STATUSES = ["OPEN", "PENDING", "RESOLVED", "ARCHIVED"] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];

export const CONVERSATION_PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;
export type ConversationPriority = (typeof CONVERSATION_PRIORITIES)[number];

export const MESSAGE_DELIVERY_STATUSES = ["SENDING", "SENT", "FAILED"] as const;
export type MessageDeliveryStatus = (typeof MESSAGE_DELIVERY_STATUSES)[number];

export const ATTACHMENT_SCAN_STATUSES = ["PENDING_SCAN", "CLEAN", "INFECTED", "FAILED"] as const;
export type AttachmentScanStatus = (typeof ATTACHMENT_SCAN_STATUSES)[number];

/**
 * Discriminated Union for Auth State Machine (zero full session while OTP_PENDING).
 */
export type AuthState =
  | { readonly status: "ANONYMOUS" }
  | { readonly status: "OTP_PENDING"; readonly challengeId: string; readonly maskedEmail: string }
  | { readonly status: "OTP_LOCKED"; readonly retryAfterSeconds: number }
  | { readonly status: "MFA_TOTP_REQUIRED"; readonly userId: string }
  | { readonly status: "AUTHENTICATED"; readonly userId: string; readonly aal: "aal1" | "aal2" };

export interface TenantContext {
  readonly userId: string;
  readonly workspaceId: string;
  readonly workspaceRole: TenantRole;
  readonly siteId?: string;
  readonly siteRole?: TenantRole;
}

export interface ApiErrorBody {
  readonly code: string;
  readonly message: string;
  readonly requestId: string;
  readonly details?: Readonly<Record<string, unknown>>;
}

export interface ApiMeta {
  readonly nextCursor?: string | null;
  readonly hasMore?: boolean;
  readonly requestId: string;
}

export type ApiResponse<T> =
  | {
      readonly success: true;
      readonly data: T;
      readonly meta: ApiMeta | null;
      readonly error: null;
    }
  | {
      readonly success: false;
      readonly data: null;
      readonly meta: null;
      readonly error: ApiErrorBody;
    };

/**
 * Validates allowed server-side Conversation status transitions.
 * VIEWER is strictly read-only and prohibited from EVERY status transition.
 */
export function isAllowedStatusTransition(
  from: ConversationStatus,
  to: ConversationStatus,
  actorRole: TenantRole,
): boolean {
  if (actorRole === "VIEWER") return false;
  if (from === to) return false;

  switch (from) {
    case "OPEN":
      return to === "PENDING" || to === "RESOLVED";
    case "PENDING":
      return to === "OPEN" || to === "RESOLVED";
    case "RESOLVED":
      if (to === "OPEN") return true;
      if (to === "ARCHIVED") {
        return actorRole === "OWNER" || actorRole === "ADMIN" || actorRole === "SUPERVISOR";
      }
      return false;
    case "ARCHIVED":
      if (to === "OPEN") {
        return actorRole === "OWNER" || actorRole === "ADMIN" || actorRole === "SUPERVISOR";
      }
      return false;
    default: {
      const _exhaustive: never = from;
      return _exhaustive;
    }
  }
}
