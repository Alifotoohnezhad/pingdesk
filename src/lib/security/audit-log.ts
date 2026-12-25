import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logEvent } from "@/lib/logging/logger";
import { redactSensitiveData } from "@/lib/logging/redact";

export interface AuditLogInput {
  readonly workspaceId?: string | null;
  readonly siteId?: string | null;
  readonly actorUserId?: string | null;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId?: string | null;
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly ipAddress?: string | null;
}

export async function writeAuditLog(entry: AuditLogInput): Promise<void> {
  const safeMeta = redactSensitiveData(entry.metadata ?? {}) as Record<string, unknown>;
  try {
    const admin = createSupabaseAdminClient();
    await admin.from("audit_logs").insert({
      workspace_id: entry.workspaceId ?? null,
      site_id: entry.siteId ?? null,
      actor_user_id: entry.actorUserId ?? null,
      action: entry.action,
      resource_type: entry.resourceType,
      resource_id: entry.resourceId ?? null,
      metadata: safeMeta,
      ip_address: entry.ipAddress ?? null,
    });
  } catch (err) {
    logEvent("error", "audit_log.write_failed", { action: entry.action, err });
  }
}
