import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computeBackoffDelayMs,
  processOutboxBatch,
  verifyCronSecret,
  type OutboxAdminClient,
} from "@/lib/outbox/processors";
import type { OutboxEventRow } from "@/types/database";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const SITE_ID = "22222222-2222-4222-8222-222222222222";
const CONV_ID = "33333333-3333-4333-8333-333333333333";
const ATT_ID = "44444444-4444-4444-8444-444444444444";
const USER_ID = "55555555-5555-4555-8555-555555555555";

const VALID_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
const EICAR_BYTES = new TextEncoder().encode(
  "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*",
);

function makeEvent(overrides: Partial<OutboxEventRow>): OutboxEventRow {
  return {
    id: overrides.id ?? "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    workspace_id: overrides.workspace_id ?? WS_ID,
    event_type: overrides.event_type ?? "AUDIT_LOG_DISPATCH",
    payload: overrides.payload ?? {},
    idempotency_key: overrides.idempotency_key ?? "key-1",
    status: overrides.status ?? "PROCESSING",
    attempts: overrides.attempts ?? 1,
    max_attempts: overrides.max_attempts ?? 5,
    next_retry_at: overrides.next_retry_at ?? "2026-12-26T10:00:00.000Z",
    processed_at: null,
    last_error: null,
    locked_at: "2026-12-26T10:00:00.000Z",
    locked_by: overrides.locked_by ?? "worker-test",
    dead_lettered_at: null,
    created_at: "2026-12-26T10:00:00.000Z",
    updated_at: "2026-12-26T10:00:00.000Z",
  };
}

interface MockState {
  claimed: OutboxEventRow[];
  liveOutboxRow?: OutboxEventRow;
  attachmentScanStatus: "PENDING_SCAN" | "CLEAN" | "INFECTED";
  storageBytes: Uint8Array | null;
  storageDownloadError?: boolean;
  removedStoragePaths: string[];
  existingNotificationId: string | null;
  existingDeliveryLogId: string | null;
  outboxUpdates: Array<Record<string, unknown>>;
  attachmentUpdates: Array<Record<string, unknown>>;
  notificationsInserted: Array<Record<string, unknown>>;
  deliveryLogsInserted: Array<Record<string, unknown>>;
  auditLogsInserted: Array<Record<string, unknown>>;
  jobLogsInserted: Array<Record<string, unknown>>;
}

function createFakeOutboxAdmin(state: MockState): OutboxAdminClient {
  return {
    async rpc(fn: string) {
      if (fn === "claim_outbox_events") {
        return { data: state.claimed, error: null };
      }
      return { data: null, error: { message: "unknown rpc" } };
    },
    from(table: string) {
      return {
        select() {
          const chain = {
            eq() {
              return chain;
            },
            async maybeSingle() {
              if (table === "message_attachments") {
                return {
                  data: {
                    id: ATT_ID,
                    scan_status: state.attachmentScanStatus,
                    storage_path: `${WS_ID}/${SITE_ID}/${CONV_ID}/file.png`,
                  },
                  error: null,
                };
              }
              if (table === "notifications") {
                return {
                  data: state.existingNotificationId ? { id: state.existingNotificationId } : null,
                  error: null,
                };
              }
              if (table === "notification_delivery_logs") {
                return {
                  data: state.existingDeliveryLogId ? { id: state.existingDeliveryLogId } : null,
                  error: null,
                };
              }
              return { data: null, error: null };
            },
          };
          return chain;
        },
        update(patch: Record<string, unknown>) {
          const filters: Array<{ col: string; val: unknown }> = [];
          const applyOutbox = (): { data: Array<{ id: string }>; error: null } => {
            if (table !== "outbox_events") {
              if (table === "message_attachments") {
                state.attachmentUpdates.push(patch);
                if (patch["scan_status"] === "CLEAN" || patch["scan_status"] === "INFECTED") {
                  state.attachmentScanStatus = patch["scan_status"];
                }
              }
              return { data: [{ id: "ok" }], error: null };
            }

            // Evaluate exact lease ownership filters (.eq("id"), .eq("status"), .eq("locked_by"), .eq("attempts"))
            const row = state.liveOutboxRow ?? state.claimed[0];
            if (!row) return { data: [], error: null };
            for (const f of filters) {
              if ((row as unknown as Record<string, unknown>)[f.col] !== f.val) {
                return { data: [], error: null }; // Lease lost -> 0 rows updated!
              }
            }
            state.outboxUpdates.push(patch);
            if (state.liveOutboxRow) {
              Object.assign(state.liveOutboxRow, patch);
            }
            return { data: [{ id: row.id }], error: null };
          };

          const chain = {
            eq(col: string, val: unknown) {
              filters.push({ col, val });
              return chain;
            },
            select() {
              return Promise.resolve(applyOutbox());
            },
            then(resolve: (val: { data: Array<{ id: string }>; error: null }) => void) {
              resolve(applyOutbox());
            },
          };
          return chain;
        },
        insert(row: Record<string, unknown>) {
          if (table === "notifications") {
            state.notificationsInserted.push(row);
            state.existingNotificationId = "notif-1";
            return {
              select() {
                return {
                  async single() {
                    return { data: { id: "notif-1" }, error: null };
                  },
                };
              },
            };
          }
          if (table === "notification_delivery_logs") {
            state.deliveryLogsInserted.push(row);
            state.existingDeliveryLogId = "log-1";
          }
          if (table === "audit_logs") state.auditLogsInserted.push(row);
          if (table === "background_job_logs") state.jobLogsInserted.push(row);
          return Promise.resolve({ data: row, error: null });
        },
      };
    },
    storage: {
      from() {
        return {
          async download() {
            if (state.storageDownloadError || !state.storageBytes) {
              return { data: null, error: { message: "Storage transient failure" } };
            }
            return { data: state.storageBytes, error: null };
          },
          async remove(paths: string[]) {
            state.removedStoragePaths.push(...paths);
            return { data: paths, error: null };
          },
        };
      },
    },
  };
}

function makeBaseState(overrides: Partial<MockState>): MockState {
  return {
    claimed: [],
    attachmentScanStatus: "PENDING_SCAN",
    storageBytes: null,
    removedStoragePaths: [],
    existingNotificationId: null,
    existingDeliveryLogId: null,
    outboxUpdates: [],
    attachmentUpdates: [],
    notificationsInserted: [],
    deliveryLogsInserted: [],
    auditLogsInserted: [],
    jobLogsInserted: [],
    ...overrides,
  };
}

describe("Outbox Worker Backoff, Lease Fencing & Real Processors", () => {
  const prevAvEnabled = process.env.ATTACHMENTS_ANTIVIRUS_ENABLED;

  afterEach(() => {
    vi.restoreAllMocks();
    if (prevAvEnabled === undefined) delete process.env.ATTACHMENTS_ANTIVIRUS_ENABLED;
    else process.env.ATTACHMENTS_ANTIVIRUS_ENABLED = prevAvEnabled;
  });

  it("grows exponentially with bounded jitter and caps at 30 minutes + 20% jitter", () => {
    const d1 = computeBackoffDelayMs(1, () => 0.5);
    const d2 = computeBackoffDelayMs(2, () => 0.5);
    const d3 = computeBackoffDelayMs(3, () => 0.5);
    const dMax = computeBackoffDelayMs(20, () => 1);

    expect(d1).toBe(5_500);
    expect(d2).toBe(11_000);
    expect(d3).toBe(22_000);
    expect(dMax).toBe(36 * 60 * 1000);
  });

  it("verifies cron secret with constant-time comparison", () => {
    expect(verifyCronSecret("secret-token-1234", "secret-token-1234")).toBe(true);
    expect(verifyCronSecret("wrong-token-12345", "secret-token-1234")).toBe(false);
    expect(verifyCronSecret(null, "secret-token-1234")).toBe(false);
    expect(verifyCronSecret("secret-token-1234", undefined)).toBe(false);
  });

  it("refuses to mark attachments CLEAN when real antivirus engine gate is disabled", async () => {
    delete process.env.ATTACHMENTS_ANTIVIRUS_ENABLED;
    const evt = makeEvent({
      event_type: "ATTACHMENT_MALWARE_SCAN",
      payload: {
        attachmentId: ATT_ID,
        siteId: SITE_ID,
        conversationId: CONV_ID,
        storagePath: `${WS_ID}/${SITE_ID}/${CONV_ID}/file.png`,
        fileName: "screenshot.png",
        mimeType: "image/png",
        sizeBytes: VALID_PNG.byteLength,
      },
    });
    const state = makeBaseState({
      claimed: [evt],
      liveOutboxRow: { ...evt },
      storageBytes: VALID_PNG,
    });

    const summary = await processOutboxBatch({
      admin: createFakeOutboxAdmin(state),
      workerId: "worker-test",
    });

    expect(summary.completed).toBe(0);
    expect(summary.deadLettered).toBe(1);
    expect(state.attachmentUpdates).toHaveLength(0);
    expect(state.attachmentScanStatus).toBe("PENDING_SCAN");
    expect(String(state.outboxUpdates[0]?.["last_error"])).toContain(
      "ANTIVIRUS_ENGINE_UNAVAILABLE",
    );
  });

  it("scans clean PNG attachment via ATTACHMENT_MALWARE_SCAN when antivirus gate is enabled and only then marks COMPLETED", async () => {
    process.env.ATTACHMENTS_ANTIVIRUS_ENABLED = "true";
    const evt = makeEvent({
      event_type: "ATTACHMENT_MALWARE_SCAN",
      payload: {
        attachmentId: ATT_ID,
        siteId: SITE_ID,
        conversationId: CONV_ID,
        storagePath: `${WS_ID}/${SITE_ID}/${CONV_ID}/file.png`,
        fileName: "screenshot.png",
        mimeType: "image/png",
        sizeBytes: VALID_PNG.byteLength,
      },
    });
    const state = makeBaseState({
      claimed: [evt],
      liveOutboxRow: { ...evt },
      storageBytes: VALID_PNG,
    });

    const summary = await processOutboxBatch({
      admin: createFakeOutboxAdmin(state),
      workerId: "worker-test",
    });

    expect(summary.completed).toBe(1);
    expect(summary.leaseLost).toBe(0);
    expect(state.attachmentUpdates).toEqual([{ scan_status: "CLEAN" }]);
    expect(state.outboxUpdates[0]?.["status"]).toBe("COMPLETED");
    expect(state.jobLogsInserted.map((l) => l["status"])).toEqual(["STARTED", "SUCCEEDED"]);
  });

  it("flags EICAR signature as INFECTED, removes file from Storage, and logs quarantine audit entry", async () => {
    const evt = makeEvent({
      event_type: "ATTACHMENT_MALWARE_SCAN",
      payload: {
        attachmentId: ATT_ID,
        siteId: SITE_ID,
        conversationId: CONV_ID,
        storagePath: `${WS_ID}/${SITE_ID}/${CONV_ID}/note.txt`,
        fileName: "note.txt",
        mimeType: "text/plain",
        sizeBytes: EICAR_BYTES.byteLength,
      },
    });
    const state = makeBaseState({
      claimed: [evt],
      liveOutboxRow: { ...evt },
      storageBytes: EICAR_BYTES,
    });

    const summary = await processOutboxBatch({
      admin: createFakeOutboxAdmin(state),
      workerId: "worker-test",
    });

    expect(summary.completed).toBe(1);
    expect(state.attachmentUpdates).toEqual([{ scan_status: "INFECTED" }]);
    expect(state.removedStoragePaths).toEqual([`${WS_ID}/${SITE_ID}/${CONV_ID}/note.txt`]);
    expect(state.auditLogsInserted).toHaveLength(1);
    expect(state.auditLogsInserted[0]?.["action"]).toBe("attachment.scan_infected");
  });

  it("processes IN_APP_NOTIFICATION idempotently and completes missing delivery logs on retry", async () => {
    const evt = makeEvent({
      event_type: "IN_APP_NOTIFICATION",
      payload: {
        workspaceId: WS_ID,
        userId: USER_ID,
        eventType: "SLA_WARNING",
        title: "SLA Warning",
        body: "Ticket approaching SLA",
        dedupKey: "sla:conv:1",
      },
    });
    // Simulate prior partial failure where notification existed but delivery log was missing
    const state = makeBaseState({
      claimed: [evt],
      liveOutboxRow: { ...evt },
      existingNotificationId: "notif-1",
      existingDeliveryLogId: null,
    });

    const summary = await processOutboxBatch({
      admin: createFakeOutboxAdmin(state),
      workerId: "worker-test",
    });

    expect(summary.completed).toBe(1);
    expect(state.notificationsInserted).toHaveLength(0);
    expect(state.deliveryLogsInserted).toHaveLength(1);
  });

  it("prevents stale Worker A from overwriting Worker B's COMPLETED row after lease expiry (fencing token)", async () => {
    process.env.ATTACHMENTS_ANTIVIRUS_ENABLED = "true";
    // Worker A claimed attempt=1 with locked_by='worker-A', then stalled while Worker B finished attempt=2 -> COMPLETED
    const staleWorkerAEvent = makeEvent({
      event_type: "ATTACHMENT_MALWARE_SCAN",
      attempts: 1,
      locked_by: "worker-A",
      payload: {
        attachmentId: ATT_ID,
        siteId: SITE_ID,
        conversationId: CONV_ID,
        storagePath: `${WS_ID}/${SITE_ID}/${CONV_ID}/file.png`,
        fileName: "screenshot.png",
        mimeType: "image/png",
        sizeBytes: VALID_PNG.byteLength,
      },
    });

    const liveCompletedRow: OutboxEventRow = {
      ...staleWorkerAEvent,
      status: "COMPLETED",
      attempts: 2,
      locked_by: null,
      locked_at: null,
      processed_at: "2026-12-26T10:05:05.000Z",
    };

    // Case 1: Worker A fails (Storage timeout) after Worker B already marked COMPLETED
    const failState = makeBaseState({
      claimed: [staleWorkerAEvent],
      liveOutboxRow: { ...liveCompletedRow },
      storageDownloadError: true,
    });

    const failSummary = await processOutboxBatch({
      admin: createFakeOutboxAdmin(failState),
      workerId: "worker-A",
    });

    expect(failSummary.leaseLost).toBe(1);
    expect(failSummary.retried).toBe(0);
    expect(failSummary.deadLettered).toBe(0);
    expect(failState.outboxUpdates).toHaveLength(0);
    expect(failState.liveOutboxRow?.status).toBe("COMPLETED");

    // Case 2: Worker A completes after Worker B reclaimed attempt=2 (locked_by='worker-B')
    const liveReclaimedRow: OutboxEventRow = {
      ...staleWorkerAEvent,
      status: "PROCESSING",
      attempts: 2,
      locked_by: "worker-B",
    };
    const completeState = makeBaseState({
      claimed: [staleWorkerAEvent],
      liveOutboxRow: { ...liveReclaimedRow },
      storageBytes: VALID_PNG,
    });

    const completeSummary = await processOutboxBatch({
      admin: createFakeOutboxAdmin(completeState),
      workerId: "worker-A",
    });

    expect(completeSummary.leaseLost).toBe(1);
    expect(completeSummary.completed).toBe(0);
    expect(completeState.outboxUpdates).toHaveLength(0);
    expect(completeState.liveOutboxRow?.locked_by).toBe("worker-B");
  });

  it("NEVER marks unsupported event types COMPLETED; dead-letters them with explicit error", async () => {
    const evt = makeEvent({
      event_type: "UNIMPLEMENTED_WEBHOOK_SYNC",
      attempts: 1,
      max_attempts: 5,
    });
    const state = makeBaseState({ claimed: [evt], liveOutboxRow: { ...evt } });

    const summary = await processOutboxBatch({
      admin: createFakeOutboxAdmin(state),
      workerId: "worker-test",
    });

    expect(summary.completed).toBe(0);
    expect(summary.deadLettered).toBe(1);
    expect(state.outboxUpdates[0]?.["status"]).toBe("DEAD_LETTER");
    expect(String(state.outboxUpdates[0]?.["last_error"])).toContain("UNSUPPORTED_EVENT_TYPE");
  });

  it("retries transient failure with canonical next_retry_at and dead-letters once max_attempts is reached", async () => {
    const basePayload = {
      attachmentId: ATT_ID,
      siteId: SITE_ID,
      conversationId: CONV_ID,
      storagePath: `${WS_ID}/${SITE_ID}/${CONV_ID}/file.png`,
      fileName: "screenshot.png",
      mimeType: "image/png",
      sizeBytes: VALID_PNG.byteLength,
    };

    const retryEvt = makeEvent({
      event_type: "ATTACHMENT_MALWARE_SCAN",
      payload: basePayload,
      attempts: 2,
      max_attempts: 5,
    });
    const retryState = makeBaseState({
      claimed: [retryEvt],
      liveOutboxRow: { ...retryEvt },
      storageDownloadError: true,
    });

    const retrySummary = await processOutboxBatch({
      admin: createFakeOutboxAdmin(retryState),
      workerId: "worker-test",
      now: () => 1_700_000_000_000,
      random: () => 0,
    });

    expect(retrySummary.retried).toBe(1);
    expect(retryState.outboxUpdates[0]?.["status"]).toBe("PENDING");
    expect(retryState.outboxUpdates[0]?.["next_retry_at"]).toBe(
      new Date(1_700_000_000_000 + 10_000).toISOString(),
    );

    const deadEvt = makeEvent({
      event_type: "ATTACHMENT_MALWARE_SCAN",
      payload: basePayload,
      attempts: 5,
      max_attempts: 5,
    });
    const deadState = makeBaseState({
      claimed: [deadEvt],
      liveOutboxRow: { ...deadEvt },
      storageDownloadError: true,
    });

    const deadSummary = await processOutboxBatch({
      admin: createFakeOutboxAdmin(deadState),
      workerId: "worker-test",
    });

    expect(deadSummary.deadLettered).toBe(1);
    expect(deadState.outboxUpdates[0]?.["status"]).toBe("DEAD_LETTER");
  });

  it("rejects unauthorized worker HTTP requests with 401", async () => {
    const prevSecret = process.env.WORKER_CRON_SECRET;
    process.env.WORKER_CRON_SECRET = "super_secure_worker_cron_secret_value_1234";
    try {
      const { POST } = await import("@/app/api/v1/worker/outbox/route");
      const req = new NextRequest("https://app.pingdesk.test/api/v1/worker/outbox", {
        method: "POST",
        headers: { Authorization: "Bearer wrong_secret" },
      });
      const res = await POST(req);
      expect(res.status).toBe(401);
    } finally {
      if (prevSecret === undefined) delete process.env.WORKER_CRON_SECRET;
      else process.env.WORKER_CRON_SECRET = prevSecret;
    }
  });
});
