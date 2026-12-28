import type { WidgetConfigDto } from "@/lib/validation/schemas";
import type { ConversationPriority, ConversationStatus, Locale, ThemeMode } from "@/types/domain";
import type { TenantRole } from "@/config/permissions";

/**
 * Canonical TypeScript database contract reconciled against
 * supabase/migrations/0001..0004.
 */
export interface SiteRow {
  readonly id: string;
  readonly workspace_id: string;
  readonly name: string;
  readonly site_key: string;
  readonly status: "ACTIVE" | "PAUSED" | "ARCHIVED";
  readonly created_at: string;
  readonly updated_at: string;
}

export interface WorkspaceRow {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly status: "ACTIVE" | "SUSPENDED" | "ARCHIVED";
  readonly created_by: string;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface SiteDomainRow {
  readonly id: string;
  readonly workspace_id: string;
  readonly site_id: string;
  readonly hostname: string;
  readonly allow_subdomains: boolean;
  readonly is_verified: boolean;
  readonly verification_token: string | null;
  readonly created_at: string;
}

export interface DepartmentRow {
  readonly id: string;
  readonly workspace_id: string;
  readonly site_id: string;
  readonly name: string;
  readonly description: string;
  readonly emoji: string;
  readonly color: string;
  readonly greeting_message: string;
  readonly is_enabled: boolean;
  readonly is_default: boolean;
  readonly is_custom: boolean;
  readonly sort_order: number;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface VisitorIdentityRow {
  readonly id: string;
  readonly workspace_id: string;
  readonly site_id: string;
  readonly display_name: string;
  readonly email: string | null;
  readonly first_seen_at: string;
  readonly last_seen_at: string;
  readonly metadata: Readonly<Record<string, unknown>>;
}

export interface VisitorSessionRow {
  readonly id: string;
  readonly workspace_id: string;
  readonly site_id: string;
  readonly visitor_identity_id: string;
  readonly token_hash: string;
  readonly origin_host: string;
  readonly expires_at: string;
  readonly revoked_at: string | null;
  readonly created_at: string;
}

export interface ConversationRow {
  readonly id: string;
  readonly workspace_id: string;
  readonly site_id: string;
  readonly visitor_identity_id: string;
  readonly department_id: string | null;
  readonly assigned_agent_id: string | null;
  readonly status: ConversationStatus;
  readonly priority: ConversationPriority;
  readonly subject: string;
  readonly tags: readonly string[];
  readonly current_page_url: string | null;
  readonly referrer_url: string | null;
  readonly version: number;
  readonly reopen_count: number;
  readonly last_message_preview: string;
  readonly last_message_at: string;
  readonly first_response_at: string | null;
  readonly resolved_at: string | null;
  readonly sla_due_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface MessageRow {
  readonly id: string;
  readonly workspace_id: string;
  readonly site_id: string;
  readonly conversation_id: string;
  readonly seq_number: number;
  readonly sender_type: "VISITOR" | "AGENT" | "SYSTEM";
  readonly sender_user_id: string | null;
  readonly content: string;
  readonly is_internal_note: boolean;
  readonly idempotency_key: string;
  readonly created_at: string;
}

export interface MessageAttachmentRow {
  readonly id: string;
  readonly workspace_id: string;
  readonly site_id: string;
  readonly conversation_id: string;
  readonly message_id: string | null;
  readonly storage_path: string;
  readonly safe_file_name: string;
  readonly detected_mime: string;
  readonly byte_size: number;
  readonly scan_status: "PENDING_SCAN" | "CLEAN" | "INFECTED" | "FAILED";
  readonly uploaded_by_type: "VISITOR" | "AGENT";
  readonly expires_at: string | null;
  readonly created_at: string;
}

export interface NotificationRow {
  readonly id: string;
  readonly workspace_id: string;
  readonly user_id: string;
  readonly event_type: string;
  readonly title: string;
  readonly body: string;
  readonly link_path: string | null;
  readonly dedup_key: string | null;
  readonly read_at: string | null;
  readonly created_at: string;
}

export interface OutboxEventRow {
  readonly id: string;
  readonly workspace_id: string | null;
  readonly event_type: string;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly idempotency_key: string;
  readonly status: "PENDING" | "PROCESSING" | "COMPLETED" | "DEAD_LETTER";
  readonly attempts: number;
  readonly max_attempts: number;
  readonly next_retry_at: string;
  readonly processed_at: string | null;
  readonly last_error: string | null;
  readonly locked_at: string | null;
  readonly locked_by: string | null;
  readonly dead_lettered_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface UpdateConversationAtomicArgs {
  readonly p_workspace_id: string;
  readonly p_site_id: string;
  readonly p_conversation_id: string;
  readonly p_expected_version: number;
  readonly p_actor_user_id: string;
  readonly p_new_status: ConversationStatus | null;
  readonly p_new_agent_id: string | null;
  readonly p_unassign: boolean;
  readonly p_new_department_id: string | null;
  readonly p_clear_department: boolean;
  readonly p_new_priority: ConversationPriority | null;
  readonly p_new_tags: readonly string[] | null;
}

export type UpdateConversationOutcome =
  "UPDATED" | "CONFLICT" | "NOT_FOUND" | "FORBIDDEN" | "INVALID_TRANSITION" | "INVALID_TARGET";

export interface UpdateConversationAtomicResult {
  readonly outcome: UpdateConversationOutcome;
  readonly current_version: number;
  readonly status: ConversationStatus | null;
  readonly assigned_agent_id: string | null;
  readonly department_id: string | null;
  readonly priority: ConversationPriority | null;
  readonly tags: readonly string[] | null;
}

export interface ProfileRow {
  readonly id: string;
  readonly email: string;
  readonly full_name: string;
  readonly avatar_path: string | null;
  readonly locale: Locale;
  readonly theme: ThemeMode;
  readonly timezone: string;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface SiteMemberRow {
  readonly workspace_id: string;
  readonly site_id: string;
  readonly user_id: string;
  readonly role: TenantRole;
  readonly availability_status: "ONLINE" | "AWAY" | "OFFLINE";
  readonly max_concurrent_chats: number;
  readonly status: "ACTIVE" | "REVOKED";
}

export const DEFAULT_WIDGET_CONFIG: WidgetConfigDto = {
  brandHex: "#4F46E5",
  opacity: 100,
  widgetTheme: "dark",
  launcherStyle: "bubble",
  position: "end",
  offsetX: 20,
  offsetY: 20,
  borderRadius: 24,
  headerTitle: "پشتیبانی زنده PingDesk",
  welcomeMessage:
    "سلام 👋 هر سوالی درباره سفارش، فاکتور یا پشتیبانی فنی دارید همین‌جا بپرسید تا فوراً به کارشناس متصل شوید.",
  enableDeptRouting: false,
  enableOfflineForm: true,
  enableAttachments: true,
  enableTeamAvatars: true,
  showBranding: true,
};
