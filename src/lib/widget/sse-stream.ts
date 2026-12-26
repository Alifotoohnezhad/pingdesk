import { AppError } from "@/lib/errors/app-error";
import { isOriginAllowedForSite } from "@/lib/security/domain-validator";
import { hashVisitorToken } from "@/lib/security/visitor-token";

export interface WidgetStreamMessageRow {
  readonly id: string;
  readonly conversation_id: string;
  readonly seq_number: number;
  readonly sender_type: "VISITOR" | "AGENT" | "SYSTEM";
  readonly content: string;
  readonly created_at: string;
}

export interface WidgetStreamAdminClient {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from(table: string): any;
}

export interface AuthenticatedWidgetStreamContext {
  readonly workspaceId: string;
  readonly siteId: string;
  readonly conversationId: string;
  readonly visitorIdentityId: string;
  readonly tokenHash: string;
}

export const MAX_CONCURRENT_STREAMS_PER_VISITOR = 3;

const activeStreamsByVisitor = new Map<string, number>();

export function acquireVisitorStreamSlot(
  visitorKey: string,
  maxConcurrent: number = MAX_CONCURRENT_STREAMS_PER_VISITOR,
): boolean {
  const current = activeStreamsByVisitor.get(visitorKey) ?? 0;
  if (current >= maxConcurrent) return false;
  activeStreamsByVisitor.set(visitorKey, current + 1);
  return true;
}

export function releaseVisitorStreamSlot(visitorKey: string): void {
  const current = activeStreamsByVisitor.get(visitorKey) ?? 0;
  if (current <= 1) {
    activeStreamsByVisitor.delete(visitorKey);
  } else {
    activeStreamsByVisitor.set(visitorKey, current - 1);
  }
}

export function getActiveVisitorStreamCount(visitorKey: string): number {
  return activeStreamsByVisitor.get(visitorKey) ?? 0;
}

export async function authenticateWidgetStreamRequest(params: {
  admin: WidgetStreamAdminClient;
  siteKey: string;
  conversationId: string | null;
  rawToken: string | null;
  originHeader: string | null;
  allowLocalhostInDev?: boolean;
  now?: () => Date;
}): Promise<AuthenticatedWidgetStreamContext> {
  if (!params.conversationId || !params.rawToken) {
    throw new AppError({
      code: "UNAUTHORIZED",
      message: "Visitor authentication and conversationId are required.",
      statusCode: 401,
    });
  }

  const nowIso = (params.now ?? (() => new Date()))().toISOString();

  const { data: site, error: siteErr } = await params.admin
    .from("sites")
    .select(
      "id, workspace_id, status, workspaces!inner ( status ), site_domains ( hostname, allow_subdomains )",
    )
    .eq("site_key", params.siteKey)
    .eq("status", "ACTIVE")
    .maybeSingle();

  const wsObj = site?.workspaces as { status?: string } | null | undefined;
  const wsActive = wsObj === undefined || wsObj === null ? true : wsObj.status === "ACTIVE";
  if (siteErr || !site || !wsActive) {
    throw new AppError({ code: "NOT_FOUND", message: "Site not found.", statusCode: 404 });
  }

  const rules = (Array.isArray(site.site_domains) ? site.site_domains : []) as Array<{
    hostname: string;
    allow_subdomains: boolean;
  }>;

  if (rules.length > 0) {
    const allowed = isOriginAllowedForSite({
      originOrHost: params.originHeader,
      rules: rules.map((r) => ({
        hostname: r.hostname,
        allowSubdomains: r.allow_subdomains,
      })),
      allowLocalhostInDev: params.allowLocalhostInDev ?? process.env.NODE_ENV !== "production",
    });

    if (!allowed) {
      throw new AppError({
        code: "FORBIDDEN",
        message: "Origin is not authorized for this widget.",
        statusCode: 403,
      });
    }
  }

  const tokenHash = hashVisitorToken(params.rawToken);
  const { data: session, error: sessionErr } = await params.admin
    .from("visitor_sessions")
    .select("visitor_identity_id, expires_at")
    .eq("workspace_id", site.workspace_id)
    .eq("site_id", site.id)
    .eq("token_hash", tokenHash)
    .is("revoked_at", null)
    .gt("expires_at", nowIso)
    .maybeSingle();

  if (sessionErr || !session) {
    throw new AppError({
      code: "UNAUTHORIZED",
      message: "Invalid or expired visitor session.",
      statusCode: 401,
    });
  }

  const { data: conv, error: convErr } = await params.admin
    .from("conversations")
    .select("id")
    .eq("id", params.conversationId)
    .eq("workspace_id", site.workspace_id)
    .eq("site_id", site.id)
    .eq("visitor_identity_id", session.visitor_identity_id)
    .maybeSingle();

  if (convErr || !conv) {
    throw new AppError({
      code: "FORBIDDEN",
      message: "Forbidden conversation.",
      statusCode: 403,
    });
  }

  return {
    workspaceId: String(site.workspace_id),
    siteId: String(site.id),
    conversationId: params.conversationId,
    visitorIdentityId: String(session.visitor_identity_id),
    tokenHash,
  };
}

export function parseLastEventSeq(raw: string | null | undefined): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  // Strict positive/zero digits only, capped safely below JS MAX_SAFE_INTEGER (15 digits)
  if (!/^\d{1,15}$/.test(trimmed)) return 0;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return 0;
  return parsed;
}

export interface CreateWidgetSseStreamParams {
  readonly admin: WidgetStreamAdminClient;
  readonly context: AuthenticatedWidgetStreamContext;
  readonly lastEventSeq: number;
  readonly signal: AbortSignal;
  readonly pollIntervalMs?: number;
  readonly heartbeatIntervalMs?: number;
  readonly sessionRecheckIntervalMs?: number;
  readonly maxDurationMs?: number;
  readonly retryMs?: number;
  readonly maxConcurrentPerVisitor?: number;
  readonly now?: () => Date;
}

/**
 * Creates a tenant-isolated, visitor-authenticated Server-Sent Events stream with:
 * - Bounded latest-100 conversation snapshot (or Last-Event-ID reconciliation on reconnect)
 * - Per-visitor concurrent connection cap with guaranteed slot release
 * - Continuous live delivery of subsequent non-internal messages (deduplicated by ID & seq_number)
 * - Periodic visitor session validity re-checks (revocation / expiry enforcement)
 * - Heartbeats, bounded serverless connection lifetime with graceful reconnect event, and leak-free cleanup
 */
export function createWidgetSseStream(
  params: CreateWidgetSseStreamParams,
): ReadableStream<Uint8Array> {
  const visitorSlotKey = `${params.context.siteId}:${params.context.visitorIdentityId}`;
  const slotAcquired = acquireVisitorStreamSlot(
    visitorSlotKey,
    params.maxConcurrentPerVisitor ?? MAX_CONCURRENT_STREAMS_PER_VISITOR,
  );
  if (!slotAcquired) {
    throw new AppError({
      code: "RATE_LIMITED",
      message: "Too many concurrent live chat connections for this session.",
      statusCode: 429,
    });
  }

  const encoder = new TextEncoder();
  const pollIntervalMs = params.pollIntervalMs ?? 1_500;
  const heartbeatIntervalMs = params.heartbeatIntervalMs ?? 15_000;
  const sessionRecheckIntervalMs = params.sessionRecheckIntervalMs ?? 15_000;
  const maxDurationMs = params.maxDurationMs ?? 50_000;
  const retryMs = params.retryMs ?? 3_000;
  const nowFn = params.now ?? (() => new Date());

  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let maxLifetimeTimer: ReturnType<typeof setTimeout> | null = null;
  let abortHandler: (() => void) | null = null;
  let slotReleased = false;
  let closed = false;
  let polling = false;

  const cleanup = () => {
    closed = true;
    if (abortHandler) {
      params.signal.removeEventListener("abort", abortHandler);
      abortHandler = null;
    }
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (maxLifetimeTimer) {
      clearTimeout(maxLifetimeTimer);
      maxLifetimeTimer = null;
    }
    if (!slotReleased) {
      slotReleased = true;
      releaseVisitorStreamSlot(visitorSlotKey);
    }
  };

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let lastSeq = params.lastEventSeq;
      const deliveredIds = new Set<string>();
      let lastSessionCheckAt = nowFn().getTime();

      const safeEnqueue = (chunk: string): boolean => {
        if (closed) return false;
        try {
          controller.enqueue(encoder.encode(chunk));
          return true;
        } catch {
          cleanup();
          return false;
        }
      };

      const safeClose = () => {
        if (closed) return;
        cleanup();
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      };

      abortHandler = () => {
        safeClose();
      };

      if (params.signal.aborted) {
        safeClose();
        return;
      }
      params.signal.addEventListener("abort", abortHandler, { once: true });

      const queryMessagesAfter = async (afterSeq: number): Promise<WidgetStreamMessageRow[]> => {
        const isInitialSnapshot = afterSeq === 0;
        let query = params.admin
          .from("messages")
          .select("id, conversation_id, seq_number, sender_type, content, created_at")
          .eq("workspace_id", params.context.workspaceId)
          .eq("site_id", params.context.siteId)
          .eq("conversation_id", params.context.conversationId)
          .eq("is_internal_note", false)
          .order("seq_number", { ascending: !isInitialSnapshot })
          .limit(100);

        if (!isInitialSnapshot) {
          query = query.gt("seq_number", afterSeq);
        }

        const { data, error } = await query;
        if (error || !Array.isArray(data)) {
          return [];
        }
        const rows = data as WidgetStreamMessageRow[];
        return isInitialSnapshot ? [...rows].sort((a, b) => a.seq_number - b.seq_number) : rows;
      };

      const isSessionStillValid = async (): Promise<boolean> => {
        const { data: activeSession, error } = await params.admin
          .from("visitor_sessions")
          .select("id")
          .eq("workspace_id", params.context.workspaceId)
          .eq("site_id", params.context.siteId)
          .eq("visitor_identity_id", params.context.visitorIdentityId)
          .eq("token_hash", params.context.tokenHash)
          .is("revoked_at", null)
          .gt("expires_at", nowFn().toISOString())
          .maybeSingle();

        return !error && Boolean(activeSession);
      };

      // Send retry hint immediately
      if (!safeEnqueue(`retry: ${retryMs}\n\n`)) return;

      // Initial snapshot or reconnection catch-up
      try {
        const initialRows = await queryMessagesAfter(lastSeq);
        const freshRows: WidgetStreamMessageRow[] = [];

        for (const row of initialRows) {
          if (deliveredIds.has(row.id)) continue;
          deliveredIds.add(row.id);
          if (row.seq_number > lastSeq) {
            lastSeq = row.seq_number;
          }
          freshRows.push(row);
        }

        if (params.lastEventSeq === 0) {
          const snapshotPayload = JSON.stringify({
            type: "snapshot",
            lastSeq,
            messages: freshRows,
          });
          if (!safeEnqueue(`id: ${lastSeq}\nevent: snapshot\ndata: ${snapshotPayload}\n\n`)) {
            return;
          }
        } else {
          for (const row of freshRows) {
            const payload = JSON.stringify({ type: "message", message: row });
            if (!safeEnqueue(`id: ${row.seq_number}\nevent: message\ndata: ${payload}\n\n`)) {
              return;
            }
          }
          const syncedPayload = JSON.stringify({ type: "synced", lastSeq });
          if (!safeEnqueue(`id: ${lastSeq}\nevent: synced\ndata: ${syncedPayload}\n\n`)) {
            return;
          }
        }
      } catch {
        safeEnqueue(
          `event: error\ndata: ${JSON.stringify({ type: "error", code: "SNAPSHOT_FAILED" })}\n\n`,
        );
        safeClose();
        return;
      }

      // Live incremental message delivery loop
      pollTimer = setInterval(async () => {
        if (closed || polling) return;
        polling = true;
        try {
          const nowMs = nowFn().getTime();
          if (nowMs - lastSessionCheckAt >= sessionRecheckIntervalMs) {
            lastSessionCheckAt = nowMs;
            const valid = await isSessionStillValid();
            if (!valid) {
              safeEnqueue(
                `event: session_expired\ndata: ${JSON.stringify({ type: "session_expired" })}\n\n`,
              );
              safeClose();
              return;
            }
          }

          const newRows = await queryMessagesAfter(lastSeq);
          for (const row of newRows) {
            if (closed) break;
            if (deliveredIds.has(row.id)) continue;
            deliveredIds.add(row.id);
            if (row.seq_number > lastSeq) {
              lastSeq = row.seq_number;
            }
            const payload = JSON.stringify({ type: "message", message: row });
            if (!safeEnqueue(`id: ${row.seq_number}\nevent: message\ndata: ${payload}\n\n`)) {
              break;
            }
          }
        } finally {
          polling = false;
        }
      }, pollIntervalMs);

      heartbeatTimer = setInterval(() => {
        safeEnqueue(`: keep-alive ${nowFn().getTime()}\n\n`);
      }, heartbeatIntervalMs);

      // Graceful close before serverless function timeout so clients reconnect cleanly via Last-Event-ID
      maxLifetimeTimer = setTimeout(() => {
        safeEnqueue(
          `id: ${lastSeq}\nevent: reconnect\ndata: ${JSON.stringify({ type: "reconnect", lastSeq })}\n\n`,
        );
        safeClose();
      }, maxDurationMs);
    },
    cancel() {
      cleanup();
    },
  });
}
