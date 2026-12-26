import { describe, expect, it, vi } from "vitest";
import {
  applyMessageSendResult,
  createOptimisticOutgoingMessage,
  markMessageForRetry,
  submitWidgetMessage,
  type WidgetChatMessage,
} from "@/features/widget/widget-client";

const CONV_ID = "11111111-1111-4111-8111-111111111111";
const MSG_ID = "22222222-2222-4222-8222-222222222222";
const IDEMP_KEY = "33333333-3333-4333-8333-333333333333";

function validSuccessResponse(overrides?: { deduplicated?: boolean; seqNumber?: number }) {
  return new Response(
    JSON.stringify({
      success: true,
      data: {
        conversationId: CONV_ID,
        visitorToken: "pdv_token_1234567890",
        deduplicated: overrides?.deduplicated ?? false,
        message: {
          id: MSG_ID,
          conversation_id: CONV_ID,
          seq_number: overrides?.seqNumber ?? 1,
          sender_type: "VISITOR",
          content: "سلام، وضعیت سفارش من چیه؟",
          created_at: "2026-12-26T10:00:00.000Z",
        },
      },
      meta: { requestId: "req-1" },
      error: null,
    }),
    { status: 201, headers: { "Content-Type": "application/json" } },
  );
}

describe("Widget Message Delivery Status & Retry Guarantees", () => {
  it("transitions SENDING -> SENT only after validated server confirmation", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(validSuccessResponse());

    const initial: readonly WidgetChatMessage[] = [
      createOptimisticOutgoingMessage({
        content: "سلام، وضعیت سفارش من چیه؟",
        idempotencyKey: IDEMP_KEY,
      }),
    ];
    expect(initial[0]?.status).toBe("SENDING");

    const result = await submitWidgetMessage({
      siteKey: "pk_live_demo_site_01",
      content: "سلام، وضعیت سفارش من چیه؟",
      idempotencyKey: IDEMP_KEY,
      fetchFn: fetchMock,
    });

    expect(result.ok).toBe(true);
    const updated = applyMessageSendResult(initial, IDEMP_KEY, result);
    expect(updated).toHaveLength(1);
    expect(updated[0]?.status).toBe("SENT");
    expect(updated[0]?.id).toBe(MSG_ID);
    expect(updated[0]?.seqNumber).toBe(1);
  });

  it("marks message FAILED (never SENT) on HTTP 4xx and preserves text & idempotency key", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          data: null,
          meta: null,
          error: { code: "FORBIDDEN", message: "Origin denied.", requestId: "req-403" },
        }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      ),
    );

    const initial = [
      createOptimisticOutgoingMessage({ content: "Need invoice", idempotencyKey: IDEMP_KEY }),
    ];
    const result = await submitWidgetMessage({
      siteKey: "pk_live_demo_site_01",
      content: "Need invoice",
      idempotencyKey: IDEMP_KEY,
      fetchFn: fetchMock,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("HTTP_4XX");
      expect(result.statusCode).toBe(403);
    }

    const updated = applyMessageSendResult(initial, IDEMP_KEY, result);
    expect(updated[0]?.status).toBe("FAILED");
    expect(updated[0]?.content).toBe("Need invoice");
    expect(updated[0]?.idempotencyKey).toBe(IDEMP_KEY);
  });

  it("marks message FAILED (never SENT) on HTTP 5xx", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          data: null,
          meta: null,
          error: { code: "INTERNAL_ERROR", message: "DB unavailable", requestId: "req-500" },
        }),
        { status: 503, headers: { "Content-Type": "application/json" } },
      ),
    );

    const initial = [
      createOptimisticOutgoingMessage({ content: "Server down test", idempotencyKey: IDEMP_KEY }),
    ];
    const result = await submitWidgetMessage({
      siteKey: "pk_live_demo_site_01",
      content: "Server down test",
      idempotencyKey: IDEMP_KEY,
      fetchFn: fetchMock,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("HTTP_5XX");
      expect(result.statusCode).toBe(503);
    }

    const updated = applyMessageSendResult(initial, IDEMP_KEY, result);
    expect(updated[0]?.status).toBe("FAILED");
    expect(updated[0]?.content).toBe("Server down test");
  });

  it("marks message FAILED on network failure", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("Failed to fetch"));

    const initial = [
      createOptimisticOutgoingMessage({ content: "Offline message", idempotencyKey: IDEMP_KEY }),
    ];
    const result = await submitWidgetMessage({
      siteKey: "pk_live_demo_site_01",
      content: "Offline message",
      idempotencyKey: IDEMP_KEY,
      fetchFn: fetchMock,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("NETWORK_ERROR");
    }
    const updated = applyMessageSendResult(initial, IDEMP_KEY, result);
    expect(updated[0]?.status).toBe("FAILED");
    expect(updated[0]?.content).toBe("Offline message");
  });

  it("marks message FAILED on malformed JSON or invalid response schema even with HTTP 200", async () => {
    const malformedFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("<html>502 Bad Gateway</html>", {
        status: 200,
        headers: { "Content-Type": "text/html" },
      }),
    );

    const r1 = await submitWidgetMessage({
      siteKey: "pk_live_demo_site_01",
      content: "Hello",
      idempotencyKey: IDEMP_KEY,
      fetchFn: malformedFetch,
    });
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.reason).toBe("INVALID_RESPONSE");

    const badSchemaFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { conversationId: "not-a-uuid" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const r2 = await submitWidgetMessage({
      siteKey: "pk_live_demo_site_01",
      content: "Hello",
      idempotencyKey: IDEMP_KEY,
      fetchFn: badSchemaFetch,
    });
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.reason).toBe("INVALID_RESPONSE");
  });

  it("aborts and marks message FAILED on request timeout", async () => {
    const hangingFetch = vi.fn<typeof fetch>().mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const abortErr = new Error("Aborted");
            abortErr.name = "AbortError";
            reject(abortErr);
          });
        }),
    );

    const result = await submitWidgetMessage({
      siteKey: "pk_live_demo_site_01",
      content: "Slow request",
      idempotencyKey: IDEMP_KEY,
      timeoutMs: 25,
      fetchFn: hangingFetch,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("TIMEOUT");
    }
  });

  it("prevents duplicate retries while SENDING and deduplicates server-confirmed retries with stable idempotencyKey", async () => {
    const sentKeys: string[] = [];
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
      const parsed = JSON.parse(String(init?.body)) as { idempotencyKey: string };
      sentKeys.push(parsed.idempotencyKey);
      return validSuccessResponse({ deduplicated: sentKeys.length > 1 });
    });

    let state: readonly WidgetChatMessage[] = [
      createOptimisticOutgoingMessage({
        content: "سلام، وضعیت سفارش من چیه؟",
        idempotencyKey: IDEMP_KEY,
      }),
    ];

    // Cannot trigger retry while already SENDING
    expect(markMessageForRetry(state, IDEMP_KEY)).toBeNull();

    // Simulate failure first
    state = applyMessageSendResult(state, IDEMP_KEY, {
      ok: false,
      reason: "NETWORK_ERROR",
      errorMessage: "Offline",
    });
    expect(state[0]?.status).toBe("FAILED");

    // Retry reuses the EXACT same idempotency key
    const retried = markMessageForRetry(state, IDEMP_KEY);
    expect(retried).not.toBeNull();
    state = retried!.messages;
    expect(state[0]?.status).toBe("SENDING");

    // Duplicate retry click while SENDING is blocked
    expect(markMessageForRetry(state, IDEMP_KEY)).toBeNull();

    const r1 = await submitWidgetMessage({
      siteKey: "pk_live_demo_site_01",
      content: retried!.target.content,
      idempotencyKey: retried!.target.idempotencyKey!,
      fetchFn: fetchMock,
    });
    state = applyMessageSendResult(state, IDEMP_KEY, r1);

    // Even if a duplicate confirmation arrives for the same server message ID, only one row exists
    const r2 = await submitWidgetMessage({
      siteKey: "pk_live_demo_site_01",
      content: retried!.target.content,
      idempotencyKey: retried!.target.idempotencyKey!,
      fetchFn: fetchMock,
    });
    state = applyMessageSendResult(state, IDEMP_KEY, r2);

    expect(sentKeys).toEqual([IDEMP_KEY, IDEMP_KEY]);
    expect(state).toHaveLength(1);
    expect(state[0]?.status).toBe("SENT");
    expect(state[0]?.id).toBe(MSG_ID);
  });

  it("recovers cleanly on successful retry after transient 500 failure", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: false, error: { message: "Temp error" } }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(validSuccessResponse());

    let state: readonly WidgetChatMessage[] = [
      createOptimisticOutgoingMessage({
        content: "سلام، وضعیت سفارش من چیه؟",
        idempotencyKey: IDEMP_KEY,
      }),
    ];

    const firstAttempt = await submitWidgetMessage({
      siteKey: "pk_live_demo_site_01",
      content: "سلام، وضعیت سفارش من چیه؟",
      idempotencyKey: IDEMP_KEY,
      fetchFn: fetchMock,
    });
    state = applyMessageSendResult(state, IDEMP_KEY, firstAttempt);
    expect(state[0]?.status).toBe("FAILED");
    expect(state[0]?.content).toBe("سلام، وضعیت سفارش من چیه؟");

    const retryPrep = markMessageForRetry(state, IDEMP_KEY)!;
    expect(retryPrep.target.idempotencyKey).toBe(IDEMP_KEY);
    state = retryPrep.messages;
    expect(state[0]?.status).toBe("SENDING");

    const secondAttempt = await submitWidgetMessage({
      siteKey: "pk_live_demo_site_01",
      content: retryPrep.target.content,
      idempotencyKey: retryPrep.target.idempotencyKey!,
      fetchFn: fetchMock,
    });
    state = applyMessageSendResult(state, IDEMP_KEY, secondAttempt);

    expect(state).toHaveLength(1);
    expect(state[0]?.status).toBe("SENT");
    expect(state[0]?.id).toBe(MSG_ID);
  });
});
