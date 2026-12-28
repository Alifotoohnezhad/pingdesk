import crypto from "node:crypto";
import { z } from "zod";
import { logEvent } from "@/lib/logging/logger";
import { isAttachmentAntivirusEnabled } from "@/lib/security/attachment-gate";
import { validateUploadedFile } from "@/lib/security/file-validation";
import type { OutboxEventRow } from "@/types/database";

const ATTACHMENTS_BUCKET = "attachments";

const EICAR_SIGNATURE = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";

export const SUPPORTED_OUTBOX_EVENT_TYPES = [
  "ATTACHMENT_MALWARE_SCAN",
  "IN_APP_NOTIFICATION",
  "AUDIT_LOG_DISPATCH",
] as const;

export type SupportedOutboxEventType = (typeof SUPPORTED_OUTBOX_EVENT_TYPES)[number];

export class OutboxProcessingError extends Error {
  public readonly code: string;
  public readonly retryable: boolean;

  constructor(params: { code: string; message: string; retryable: boolean }) {
    super(params.message);
    this.name = "OutboxProcessingError";
    this.code = params.code;
    this.retryable = params.retryable;
  }
}

export class UnsupportedOutboxEventError extends OutboxProcessingError {
  constructor(eventType: string) {
    super({
      code: "UNSUPPORTED_EVENT_TYPE",
      message: `No processor registered for outbox event type "${eventType}".`,
      retryable: false,
    });
    this.name = "UnsupportedOutboxEventError";
  }
}

export class InvalidOutboxPayloadError extends OutboxProcessingError {
  constructor(eventType: string, detail: string) {
    super({
      code: "INVALID_EVENT_PAYLOAD",
      message: `Invalid payload for outbox event "${eventType}": ${detail}`,
      retryable: false,
    });
    this.name = "InvalidOutboxPayloadError";
  }
}

export function computeBackoffDelayMs(
  attempt: number,
  randomFn: () => number = Math.random,
): number {
  const baseMs = 5_000;
  const maxMs = 30 * 60 * 1000;
  const normalizedAttempt = Math.max(1, Math.floor(attempt));
  const exponential = Math.min(maxMs, baseMs * Math.pow(2, normalizedAttempt - 1));
  const jitter = Math.floor(exponential * 0.2 * Math.min(1, Math.max(0, randomFn())));
  return exponential + jitter;
}

export function verifyCronSecret(provided: string | null, expected: string | undefined): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const attachmentScanPayloadSchema = z.object({
  attachmentId: z.string().uuid(),
  siteId: z.string().uuid(),
  conversationId: z.string().uuid(),
  storagePath: z.string().min(1).max(500),
  fileName: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(120),
  sizeBytes: z.number().int().positive(),
});

const inAppNotificationPayloadSchema = z.object({
  workspaceId: z.string().uuid(),
  userId: z.string().uuid(),
  eventType: z.string().min(1).max(80),
  title: z.string().min(1).max(200),
  body: z.string().min(1).max(2000),
  linkPath: z.string().max(500).nullable().optional(),
  dedupKey: z.string().min(1).max(200),
});

const auditLogPayloadSchema = z.object({
  workspaceId: z.string().uuid().nullable().optional(),
  siteId: z.string().uuid().nullable().optional(),
  actorUserId: z.string().uuid().nullable().optional(),
  action: z.string().min(1).max(120),
  resourceType: z.string().min(1).max(120),
  resourceId: z.string().max(120).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  ipAddress: z.string().max(120).nullable().optional(),
});

function hasMaliciousBinarySignature(bytes: Uint8Array): boolean {
  // Detect EICAR antivirus test string
  const headText = new TextDecoder("latin1").decode(bytes.slice(0, 4096));
  if (headText.includes(EICAR_SIGNATURE)) {
    return true;
  }
  // Detect PE/MZ (Windows EXE/DLL), ELF (Linux binary), Mach-O executables
  if (bytes.length >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a) return true;
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x7f &&
    bytes[1] === 0x45 &&
    bytes[2] === 0x4c &&
    bytes[3] === 0x46
  ) {
    return true;
  }
  if (
    bytes.length >= 4 &&
    ((bytes[0] === 0xcf && bytes[1] === 0xfa && bytes[2] === 0xed && bytes[3] === 0xfe) ||
      (bytes[0] === 0xfe && bytes[1] === 0xed && bytes[2] === 0xfa && bytes[3] === 0xcf))
  ) {
    return true;
  }
  return false;
}

/**
 * Minimal Supabase-compatible admin client surface required by the outbox worker.
 * Kept narrow so both the live Supabase service-role client and integration tests satisfy it.
 */
export interface OutboxAdminClient {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: any; error: any }>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from(table: string): any;
  storage: {
    from(bucket: string): {
      download(path: string): Promise<{
        data: Blob | Uint8Array | null;
        error: { message?: string } | null;
      }>;
      remove?(paths: string[]): Promise<{
        data: unknown;
        error: { message?: string } | null;
      }>;
    };
  };
}

export interface OutboxEventOutcome {
  readonly eventId: string;
  readonly eventType: string;
  readonly status: "COMPLETED" | "RETRIED" | "DEAD_LETTER" | "LEASE_LOST";
  readonly attempts: number;
  readonly errorCode?: string;
}

export interface OutboxBatchSummary {
  readonly workerId: string;
  readonly claimed: number;
  readonly completed: number;
  readonly retried: number;
  readonly deadLettered: number;
  readonly leaseLost: number;
  readonly failed: number;
  readonly outcomes: readonly OutboxEventOutcome[];
}

async function processAttachmentMalwareScan(
  admin: OutboxAdminClient,
  event: OutboxEventRow,
): Promise<void> {
  const parsed = attachmentScanPayloadSchema.safeParse(event.payload);
  if (!parsed.success) {
    throw new InvalidOutboxPayloadError(
      event.event_type,
      "Missing or invalid attachment metadata.",
    );
  }

  const { attachmentId, siteId, storagePath, fileName, mimeType } = parsed.data;

  // Idempotency check: inspect existing attachment row
  let selectQuery = admin
    .from("message_attachments")
    .select("id, scan_status, storage_path")
    .eq("id", attachmentId)
    .eq("site_id", siteId);

  if (event.workspace_id) {
    selectQuery = selectQuery.eq("workspace_id", event.workspace_id);
  }

  const { data: existing, error: fetchErr } = await selectQuery.maybeSingle();

  if (fetchErr) {
    throw new OutboxProcessingError({
      code: "DB_READ_ERROR",
      message: "Failed to read attachment record for malware scan.",
      retryable: true,
    });
  }

  if (!existing) {
    throw new InvalidOutboxPayloadError(event.event_type, "Attachment record not found.");
  }

  if (existing.scan_status === "CLEAN" || existing.scan_status === "INFECTED") {
    return; // Already processed idempotently
  }

  const { data: blob, error: dlErr } = await admin.storage
    .from(ATTACHMENTS_BUCKET)
    .download(storagePath);

  if (dlErr || !blob) {
    throw new OutboxProcessingError({
      code: "STORAGE_DOWNLOAD_FAILED",
      message: "Failed to download attachment bytes from private storage.",
      retryable: true,
    });
  }

  const bytes =
    blob instanceof Uint8Array ? blob : new Uint8Array(await (blob as Blob).arrayBuffer());

  const validation = validateUploadedFile({
    fileName,
    declaredMime: mimeType,
    bytes,
  });
  const malicious = !validation.ok || hasMaliciousBinarySignature(bytes);

  // Structural validation (MIME, Magic Bytes, EICAR) is NOT a substitute for real antivirus scanning.
  // Never promote a file to CLEAN unless real antivirus scanning is explicitly enabled.
  if (!malicious && !isAttachmentAntivirusEnabled()) {
    throw new OutboxProcessingError({
      code: "ANTIVIRUS_ENGINE_UNAVAILABLE",
      message:
        "Real antivirus scanning engine is not enabled; structural checks cannot mark attachments CLEAN.",
      retryable: false,
    });
  }

  const nextScanStatus = malicious ? "INFECTED" : "CLEAN";

  const { error: updateErr } = await admin
    .from("message_attachments")
    .update({ scan_status: nextScanStatus })
    .eq("id", attachmentId)
    .eq("site_id", siteId);

  if (updateErr) {
    throw new OutboxProcessingError({
      code: "DB_WRITE_ERROR",
      message: "Failed to persist attachment scan status.",
      retryable: true,
    });
  }

  if (malicious) {
    // Quarantine by removing infected binary from the attachments bucket if storage client supports remove
    const bucket = admin.storage.from(ATTACHMENTS_BUCKET);
    if (typeof bucket.remove === "function") {
      await bucket.remove([storagePath]);
    }

    const { error: auditErr } = await admin.from("audit_logs").insert({
      workspace_id: event.workspace_id,
      site_id: siteId,
      action: "attachment.scan_infected",
      resource_type: "message_attachment",
      resource_id: attachmentId,
      metadata: {
        reason: validation.reason ?? "Malicious binary signature detected",
        quarantined: true,
        outboxEventId: event.id,
        outboxIdempotencyKey: `infected:${event.idempotency_key}`,
      },
    });
    if (auditErr && auditErr.code !== "23505") {
      throw new OutboxProcessingError({
        code: "DB_WRITE_ERROR",
        message: "Failed to record quarantine audit log for infected attachment.",
        retryable: true,
      });
    }
  }
}

async function processInAppNotification(
  admin: OutboxAdminClient,
  event: OutboxEventRow,
): Promise<void> {
  const parsed = inAppNotificationPayloadSchema.safeParse(event.payload);
  if (!parsed.success) {
    throw new InvalidOutboxPayloadError(event.event_type, "Missing required notification fields.");
  }

  const payload = parsed.data;
  if (event.workspace_id && payload.workspaceId !== event.workspace_id) {
    throw new InvalidOutboxPayloadError(
      event.event_type,
      "Notification workspaceId does not match event workspace_id.",
    );
  }

  const { data: existing, error: lookupErr } = await admin
    .from("notifications")
    .select("id")
    .eq("user_id", payload.userId)
    .eq("dedup_key", payload.dedupKey)
    .maybeSingle();

  if (lookupErr) {
    throw new OutboxProcessingError({
      code: "DB_READ_ERROR",
      message: "Failed to check notification deduplication state.",
      retryable: true,
    });
  }

  let notificationId: string | null = existing?.id ? String(existing.id) : null;

  if (!notificationId) {
    const { data: created, error: insertErr } = await admin
      .from("notifications")
      .insert({
        workspace_id: payload.workspaceId,
        user_id: payload.userId,
        event_type: payload.eventType,
        title: payload.title,
        body: payload.body,
        link_path: payload.linkPath ?? null,
        dedup_key: payload.dedupKey,
      })
      .select("id")
      .single();

    if (insertErr) {
      if (insertErr.code === "23505") {
        const { data: raced } = await admin
          .from("notifications")
          .select("id")
          .eq("user_id", payload.userId)
          .eq("dedup_key", payload.dedupKey)
          .maybeSingle();
        notificationId = raced?.id ? String(raced.id) : null;
      } else {
        throw new OutboxProcessingError({
          code: "DB_WRITE_ERROR",
          message: "Failed to insert in-app notification.",
          retryable: true,
        });
      }
    } else if (created?.id) {
      notificationId = String(created.id);
    }
  }

  if (notificationId) {
    const { data: existingLog } = await admin
      .from("notification_delivery_logs")
      .select("id")
      .eq("notification_id", notificationId)
      .eq("channel", "IN_APP")
      .maybeSingle();

    if (!existingLog) {
      const { error: logErr } = await admin.from("notification_delivery_logs").insert({
        notification_id: notificationId,
        channel: "IN_APP",
        status: "SENT",
      });
      if (logErr) {
        throw new OutboxProcessingError({
          code: "DB_WRITE_ERROR",
          message: "Failed to record notification delivery log.",
          retryable: true,
        });
      }
    }
  }
}

async function processAuditLogDispatch(
  admin: OutboxAdminClient,
  event: OutboxEventRow,
): Promise<void> {
  const parsed = auditLogPayloadSchema.safeParse(event.payload);
  if (!parsed.success) {
    throw new InvalidOutboxPayloadError(event.event_type, "Missing required audit log fields.");
  }

  const payload = parsed.data;
  if (event.workspace_id && payload.workspaceId && payload.workspaceId !== event.workspace_id) {
    throw new InvalidOutboxPayloadError(
      event.event_type,
      "Audit workspaceId does not match event workspace_id.",
    );
  }

  const { error: insertErr } = await admin.from("audit_logs").insert({
    workspace_id: payload.workspaceId ?? event.workspace_id ?? null,
    site_id: payload.siteId ?? null,
    actor_user_id: payload.actorUserId ?? null,
    action: payload.action,
    resource_type: payload.resourceType,
    resource_id: payload.resourceId ?? null,
    metadata: {
      ...(payload.metadata ?? {}),
      outboxIdempotencyKey: event.idempotency_key,
    },
    ip_address: payload.ipAddress ?? null,
  });

  if (insertErr) {
    // Database-enforced unique index idx_audit_logs_outbox_idempotency prevents duplicates
    if (insertErr.code === "23505") {
      return;
    }
    throw new OutboxProcessingError({
      code: "DB_WRITE_ERROR",
      message: "Failed to dispatch audit log entry.",
      retryable: true,
    });
  }
}

/**
 * Dispatches an outbox event to its registered, real processor.
 * Never silently succeeds for unknown/unimplemented event types.
 */
export async function executeOutboxEvent(
  admin: OutboxAdminClient,
  event: OutboxEventRow,
): Promise<void> {
  switch (event.event_type) {
    case "ATTACHMENT_MALWARE_SCAN":
      await processAttachmentMalwareScan(admin, event);
      return;
    case "IN_APP_NOTIFICATION":
      await processInAppNotification(admin, event);
      return;
    case "AUDIT_LOG_DISPATCH":
      await processAuditLogDispatch(admin, event);
      return;
    default:
      throw new UnsupportedOutboxEventError(event.event_type);
  }
}

async function safeInsertJobLog(
  admin: OutboxAdminClient,
  entry: {
    outbox_event_id: string;
    worker_id: string;
    status: "STARTED" | "SUCCEEDED" | "FAILED" | "DEAD_LETTERED";
    duration_ms?: number;
    error_code?: string | null;
  },
): Promise<void> {
  try {
    await admin.from("background_job_logs").insert(entry);
  } catch {
    // Observability log failure must not mask the authoritative outbox state transition
  }
}

export async function processOutboxBatch(params: {
  admin: OutboxAdminClient;
  workerId?: string;
  batchSize?: number;
  leaseSeconds?: number;
  now?: () => number;
  random?: () => number;
}): Promise<OutboxBatchSummary> {
  const workerId = params.workerId ?? `outbox-worker-${crypto.randomUUID().slice(0, 8)}`;
  const batchSize = params.batchSize ?? 20;
  const leaseSeconds = params.leaseSeconds ?? 300;
  const nowFn = params.now ?? Date.now;
  const randomFn = params.random ?? Math.random;

  const { data: claimed, error: claimErr } = await params.admin.rpc("claim_outbox_events", {
    p_batch_size: batchSize,
    p_worker_id: workerId,
    p_lease_seconds: leaseSeconds,
  });

  if (claimErr) {
    throw new OutboxProcessingError({
      code: "CLAIM_FAILED",
      message: "Failed to claim outbox events from database.",
      retryable: true,
    });
  }

  const events = (Array.isArray(claimed) ? claimed : []) as OutboxEventRow[];
  let completed = 0;
  let retried = 0;
  let deadLettered = 0;
  let leaseLost = 0;
  let failed = 0;
  const outcomes: OutboxEventOutcome[] = [];

  for (const evt of events) {
    const startedAt = nowFn();
    await safeInsertJobLog(params.admin, {
      outbox_event_id: evt.id,
      worker_id: workerId,
      status: "STARTED",
    });

    try {
      logEvent("info", "outbox.processing", {
        workerId,
        eventId: evt.id,
        eventType: evt.event_type,
        attempt: evt.attempts,
        maxAttempts: evt.max_attempts,
      });

      await executeOutboxEvent(params.admin, evt);

      // Lease-fenced completion: requires matching status=PROCESSING, locked_by=workerId, AND fencing token attempts=evt.attempts
      const completedIso = new Date(nowFn()).toISOString();
      const { data: updatedRows, error: completeErr } = await params.admin
        .from("outbox_events")
        .update({
          status: "COMPLETED",
          processed_at: completedIso,
          last_error: null,
          locked_at: null,
          locked_by: null,
          updated_at: completedIso,
        })
        .eq("id", evt.id)
        .eq("status", "PROCESSING")
        .eq("locked_by", workerId)
        .eq("attempts", evt.attempts)
        .select("id");

      if (completeErr) {
        throw new OutboxProcessingError({
          code: "COMPLETION_UPDATE_FAILED",
          message: "Event processed but failed to mark COMPLETED in outbox.",
          retryable: true,
        });
      }

      if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
        leaseLost += 1;
        logEvent("warn", "outbox.lease_lost_on_complete", {
          workerId,
          eventId: evt.id,
          attempt: evt.attempts,
        });
        await safeInsertJobLog(params.admin, {
          outbox_event_id: evt.id,
          worker_id: workerId,
          status: "FAILED",
          duration_ms: Math.max(0, nowFn() - startedAt),
          error_code: "LEASE_LOST",
        });
        outcomes.push({
          eventId: evt.id,
          eventType: evt.event_type,
          status: "LEASE_LOST",
          attempts: evt.attempts,
          errorCode: "LEASE_LOST",
        });
        continue;
      }

      const durationMs = Math.max(0, nowFn() - startedAt);
      await safeInsertJobLog(params.admin, {
        outbox_event_id: evt.id,
        worker_id: workerId,
        status: "SUCCEEDED",
        duration_ms: durationMs,
      });

      completed += 1;
      outcomes.push({
        eventId: evt.id,
        eventType: evt.event_type,
        status: "COMPLETED",
        attempts: evt.attempts,
      });
    } catch (err) {
      failed += 1;
      const isStructured = err instanceof OutboxProcessingError;
      const errorCode = isStructured ? err.code : "PROCESSOR_EXCEPTION";
      const retryable = isStructured ? err.retryable : true;
      const sanitizedError = (
        err instanceof Error ? `${errorCode}: ${err.message}` : `${errorCode}: Unknown error`
      ).slice(0, 400);

      const shouldDeadLetter = !retryable || evt.attempts >= evt.max_attempts;
      const failureTimeMs = nowFn();
      const failureIso = new Date(failureTimeMs).toISOString();

      if (shouldDeadLetter) {
        // Lease-fenced dead-letter update: stale workers CANNOT overwrite a newer worker's state
        const { data: dlRows } = await params.admin
          .from("outbox_events")
          .update({
            status: "DEAD_LETTER",
            dead_lettered_at: failureIso,
            last_error: sanitizedError,
            locked_at: null,
            locked_by: null,
            updated_at: failureIso,
          })
          .eq("id", evt.id)
          .eq("status", "PROCESSING")
          .eq("locked_by", workerId)
          .eq("attempts", evt.attempts)
          .select("id");

        if (!Array.isArray(dlRows) || dlRows.length === 0) {
          leaseLost += 1;
          logEvent("warn", "outbox.lease_lost_on_dead_letter", {
            workerId,
            eventId: evt.id,
            attempt: evt.attempts,
          });
          outcomes.push({
            eventId: evt.id,
            eventType: evt.event_type,
            status: "LEASE_LOST",
            attempts: evt.attempts,
            errorCode: "LEASE_LOST",
          });
          continue;
        }

        await safeInsertJobLog(params.admin, {
          outbox_event_id: evt.id,
          worker_id: workerId,
          status: "DEAD_LETTERED",
          duration_ms: Math.max(0, failureTimeMs - startedAt),
          error_code: errorCode,
        });

        deadLettered += 1;
        outcomes.push({
          eventId: evt.id,
          eventType: evt.event_type,
          status: "DEAD_LETTER",
          attempts: evt.attempts,
          errorCode,
        });
      } else {
        const delayMs = computeBackoffDelayMs(evt.attempts, randomFn);
        const nextRetryIso = new Date(failureTimeMs + delayMs).toISOString();

        // Lease-fenced retry update: stale workers CANNOT overwrite a newer worker's COMPLETED state
        const { data: retryRows } = await params.admin
          .from("outbox_events")
          .update({
            status: "PENDING",
            next_retry_at: nextRetryIso,
            last_error: sanitizedError,
            locked_at: null,
            locked_by: null,
            updated_at: failureIso,
          })
          .eq("id", evt.id)
          .eq("status", "PROCESSING")
          .eq("locked_by", workerId)
          .eq("attempts", evt.attempts)
          .select("id");

        if (!Array.isArray(retryRows) || retryRows.length === 0) {
          leaseLost += 1;
          logEvent("warn", "outbox.lease_lost_on_retry", {
            workerId,
            eventId: evt.id,
            attempt: evt.attempts,
          });
          outcomes.push({
            eventId: evt.id,
            eventType: evt.event_type,
            status: "LEASE_LOST",
            attempts: evt.attempts,
            errorCode: "LEASE_LOST",
          });
          continue;
        }

        await safeInsertJobLog(params.admin, {
          outbox_event_id: evt.id,
          worker_id: workerId,
          status: "FAILED",
          duration_ms: Math.max(0, failureTimeMs - startedAt),
          error_code: errorCode,
        });

        retried += 1;
        outcomes.push({
          eventId: evt.id,
          eventType: evt.event_type,
          status: "RETRIED",
          attempts: evt.attempts,
          errorCode,
        });
      }

      logEvent("warn", "outbox.failed", {
        workerId,
        eventId: evt.id,
        eventType: evt.event_type,
        errorCode,
        deadLettered: shouldDeadLetter,
        attempt: evt.attempts,
      });
    }
  }

  return {
    workerId,
    claimed: events.length,
    completed,
    retried,
    deadLettered,
    leaseLost,
    failed,
    outcomes,
  };
}
