import { z } from "zod";

export type WidgetDeliveryStatus = "SENDING" | "SENT" | "FAILED";

export interface WidgetChatMessage {
  readonly id: string;
  readonly idempotencyKey?: string;
  readonly seqNumber?: number;
  readonly senderType: "VISITOR" | "AGENT" | "SYSTEM";
  readonly content: string;
  readonly createdAt: string;
  readonly status: WidgetDeliveryStatus;
  readonly errorMessage?: string;
}

export const widgetServerMessageSchema = z.object({
  id: z.string().uuid(),
  conversation_id: z.string().uuid(),
  seq_number: z.coerce.number().int().positive(),
  sender_type: z.enum(["VISITOR", "AGENT", "SYSTEM"]),
  content: z.string().min(1),
  created_at: z.string().min(1),
});

export type WidgetServerMessage = z.infer<typeof widgetServerMessageSchema>;

export const widgetSendResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    conversationId: z.string().uuid(),
    message: widgetServerMessageSchema,
    visitorToken: z.string().nullable().optional(),
    deduplicated: z.boolean().optional(),
  }),
});

export type WidgetSendFailureReason =
  "HTTP_4XX" | "HTTP_5XX" | "NETWORK_ERROR" | "TIMEOUT" | "INVALID_RESPONSE";

export type WidgetSendResult =
  | {
      readonly ok: true;
      readonly conversationId: string;
      readonly message: WidgetServerMessage;
      readonly visitorToken: string | null;
      readonly deduplicated: boolean;
    }
  | {
      readonly ok: false;
      readonly reason: WidgetSendFailureReason;
      readonly statusCode?: number;
      readonly errorMessage: string;
    };

export interface SubmitWidgetMessageParams {
  readonly siteKey: string;
  readonly content: string;
  readonly idempotencyKey: string;
  readonly conversationId?: string | null;
  readonly departmentId?: string | null;
  readonly visitorToken?: string | null;
  readonly visitorEmail?: string | null;
  readonly visitorName?: string | null;
  readonly currentPageUrl?: string | null;
  readonly timeoutMs?: number;
  readonly fetchFn?: typeof fetch;
}

export const DEFAULT_WIDGET_SEND_TIMEOUT_MS = 12_000;

/**
 * Submits a visitor message with strict timeout, HTTP status checking, and Zod schema
 * validation. Never reports success unless the backend actually persists and returns a
 * valid confirmed message record.
 */
export async function submitWidgetMessage(
  params: SubmitWidgetMessageParams,
): Promise<WidgetSendResult> {
  const fetchFn = params.fetchFn ?? globalThis.fetch;
  const timeoutMs = params.timeoutMs ?? DEFAULT_WIDGET_SEND_TIMEOUT_MS;
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const payload: Record<string, unknown> = {
      content: params.content,
      idempotencyKey: params.idempotencyKey,
    };
    if (params.conversationId) payload["conversationId"] = params.conversationId;
    if (params.departmentId) payload["departmentId"] = params.departmentId;
    if (params.visitorEmail) payload["visitorEmail"] = params.visitorEmail;
    if (params.visitorName) payload["visitorName"] = params.visitorName;
    if (params.currentPageUrl) payload["currentPageUrl"] = params.currentPageUrl;

    const res = await fetchFn(`/api/v1/widget/${encodeURIComponent(params.siteKey)}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(params.visitorToken ? { Authorization: `Bearer ${params.visitorToken}` } : {}),
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let rawJson: unknown;
    try {
      rawJson = await res.json();
    } catch {
      if (!res.ok) {
        return {
          ok: false,
          reason: res.status >= 500 ? "HTTP_5XX" : "HTTP_4XX",
          statusCode: res.status,
          errorMessage: `Server rejected message (HTTP ${res.status}).`,
        };
      }
      return {
        ok: false,
        reason: "INVALID_RESPONSE",
        statusCode: res.status,
        errorMessage: "Server returned malformed JSON response.",
      };
    }

    if (!res.ok) {
      const apiErrorMessage =
        typeof rawJson === "object" &&
        rawJson !== null &&
        "error" in rawJson &&
        typeof (rawJson as { error?: { message?: unknown } }).error?.message === "string"
          ? ((rawJson as { error: { message: string } }).error.message ?? "")
          : `Request failed with HTTP ${res.status}.`;

      return {
        ok: false,
        reason: res.status >= 500 ? "HTTP_5XX" : "HTTP_4XX",
        statusCode: res.status,
        errorMessage: apiErrorMessage,
      };
    }

    const parsed = widgetSendResponseSchema.safeParse(rawJson);
    if (!parsed.success) {
      return {
        ok: false,
        reason: "INVALID_RESPONSE",
        statusCode: res.status,
        errorMessage: "Server response failed validation.",
      };
    }

    return {
      ok: true,
      conversationId: parsed.data.data.conversationId,
      message: parsed.data.data.message,
      visitorToken: parsed.data.data.visitorToken ?? null,
      deduplicated: parsed.data.data.deduplicated ?? false,
    };
  } catch (err) {
    if (timedOut || (err instanceof Error && err.name === "AbortError")) {
      return {
        ok: false,
        reason: "TIMEOUT",
        errorMessage: "Message delivery timed out. Please retry.",
      };
    }
    return {
      ok: false,
      reason: "NETWORK_ERROR",
      errorMessage: "Network error while sending message. Please check your connection and retry.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export function createOptimisticOutgoingMessage(params: {
  content: string;
  idempotencyKey: string;
  nowIso?: string;
}): WidgetChatMessage {
  return {
    id: params.idempotencyKey,
    idempotencyKey: params.idempotencyKey,
    senderType: "VISITOR",
    content: params.content,
    createdAt: params.nowIso ?? new Date().toISOString(),
    status: "SENDING",
  };
}

/**
 * Transitions a failed message back to SENDING while preserving its exact idempotencyKey.
 * Returns null if the message does not exist or is not currently FAILED (prevents double-send).
 */
export function markMessageForRetry(
  messages: readonly WidgetChatMessage[],
  idempotencyKey: string,
): { readonly messages: readonly WidgetChatMessage[]; readonly target: WidgetChatMessage } | null {
  const target = messages.find(
    (m) =>
      (m.idempotencyKey === idempotencyKey || m.id === idempotencyKey) && m.status === "FAILED",
  );
  if (!target) return null;

  const updated = messages.map((m) => {
    if (m.idempotencyKey === idempotencyKey || m.id === idempotencyKey) {
      const next: WidgetChatMessage = {
        id: m.id,
        ...(m.idempotencyKey ? { idempotencyKey: m.idempotencyKey } : {}),
        ...(m.seqNumber !== undefined ? { seqNumber: m.seqNumber } : {}),
        senderType: m.senderType,
        content: m.content,
        createdAt: m.createdAt,
        status: "SENDING",
      };
      return next;
    }
    return m;
  });

  return { messages: updated, target };
}

/**
 * Applies the backend submission result to local chat state.
 * Only transitions a message to SENT upon verified server confirmation.
 */
export function applyMessageSendResult(
  messages: readonly WidgetChatMessage[],
  idempotencyKey: string,
  result: WidgetSendResult,
): readonly WidgetChatMessage[] {
  if (!result.ok) {
    return messages.map((m) =>
      m.idempotencyKey === idempotencyKey || m.id === idempotencyKey
        ? {
            ...m,
            status: "FAILED",
            errorMessage: result.errorMessage,
          }
        : m,
    );
  }

  const confirmed: WidgetChatMessage = {
    id: result.message.id,
    idempotencyKey,
    seqNumber: result.message.seq_number,
    senderType: result.message.sender_type,
    content: result.message.content,
    createdAt: result.message.created_at,
    status: "SENT",
  };

  let replaced = false;
  const next: WidgetChatMessage[] = [];
  const seenIds = new Set<string>();

  for (const m of messages) {
    if (m.idempotencyKey === idempotencyKey || m.id === idempotencyKey) {
      if (!seenIds.has(confirmed.id)) {
        next.push(confirmed);
        seenIds.add(confirmed.id);
      }
      replaced = true;
      continue;
    }
    if (m.id === confirmed.id) {
      if (!seenIds.has(confirmed.id)) {
        next.push(confirmed);
        seenIds.add(confirmed.id);
      }
      replaced = true;
      continue;
    }
    if (!seenIds.has(m.id)) {
      next.push(m);
      seenIds.add(m.id);
    }
  }

  if (!replaced && !seenIds.has(confirmed.id)) {
    next.push(confirmed);
  }

  return next;
}

export function mergeIncomingSseMessages(
  existing: readonly WidgetChatMessage[],
  incoming: readonly WidgetServerMessage[],
): readonly WidgetChatMessage[] {
  if (incoming.length === 0) return existing;

  const byId = new Map<string, WidgetChatMessage>();
  const order: string[] = [];

  for (const msg of existing) {
    byId.set(msg.id, msg);
    order.push(msg.id);
  }

  for (const raw of incoming) {
    const mapped: WidgetChatMessage = {
      id: raw.id,
      seqNumber: raw.seq_number,
      senderType: raw.sender_type,
      content: raw.content,
      createdAt: raw.created_at,
      status: "SENT",
    };
    const prev = byId.get(raw.id);
    if (prev) {
      byId.set(raw.id, {
        ...mapped,
        ...(prev.idempotencyKey ? { idempotencyKey: prev.idempotencyKey } : {}),
      });
    } else {
      byId.set(raw.id, mapped);
      order.push(raw.id);
    }
  }

  return order
    .map((id) => byId.get(id)!)
    .sort((a, b) => {
      if (a.seqNumber !== undefined && b.seqNumber !== undefined) {
        return a.seqNumber - b.seqNumber;
      }
      return a.createdAt.localeCompare(b.createdAt);
    });
}

export interface ParsedSseFrame {
  readonly id?: string;
  readonly event: string;
  readonly data: string;
  readonly retry?: number;
}

/**
 * Incremental Server-Sent Events parser for streaming fetch responses.
 */
export function parseSseFrames(buffer: string): {
  readonly frames: readonly ParsedSseFrame[];
  readonly remainder: string;
} {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const blocks = normalized.split("\n\n");
  const remainder = blocks.pop() ?? "";
  const frames: ParsedSseFrame[] = [];

  for (const block of blocks) {
    if (!block.trim()) continue;
    let id: string | undefined;
    let event = "message";
    let retry: number | undefined;
    const dataLines: string[] = [];

    for (const line of block.split("\n")) {
      if (!line || line.startsWith(":")) continue; // Comment / heartbeat
      const colonIdx = line.indexOf(":");
      const field = colonIdx === -1 ? line : line.slice(0, colonIdx);
      const rawVal = colonIdx === -1 ? "" : line.slice(colonIdx + 1);
      const value = rawVal.startsWith(" ") ? rawVal.slice(1) : rawVal;

      if (field === "id") {
        id = value;
      } else if (field === "event") {
        event = value;
      } else if (field === "data") {
        dataLines.push(value);
      } else if (field === "retry") {
        const parsedRetry = Number.parseInt(value, 10);
        if (Number.isFinite(parsedRetry) && parsedRetry > 0) {
          retry = parsedRetry;
        }
      }
    }

    if (dataLines.length > 0 || event !== "message" || id !== undefined) {
      frames.push({
        ...(id !== undefined ? { id } : {}),
        event,
        data: dataLines.join("\n"),
        ...(retry !== undefined ? { retry } : {}),
      });
    }
  }

  return { frames, remainder };
}
