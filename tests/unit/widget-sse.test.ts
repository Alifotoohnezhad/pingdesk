import { describe, expect, it } from "vitest";
import { parseSseFrames } from "@/features/widget/widget-client";
import { hashVisitorToken } from "@/lib/security/visitor-token";
import {
  authenticateWidgetStreamRequest,
  createWidgetSseStream,
  getActiveVisitorStreamCount,
  parseLastEventSeq,
  type WidgetStreamAdminClient,
  type WidgetStreamMessageRow,
} from "@/lib/widget/sse-stream";

const WS_A = "11111111-1111-4111-8111-111111111111";
const SITE_A = "22222222-2222-4222-8222-222222222222";
const CONV_A = "33333333-3333-4333-8333-333333333333";
const CONV_OTHER = "99999999-9999-4999-8999-999999999999";
const VISITOR_A = "44444444-4444-4444-8444-444444444444";
const VISITOR_B = "55555555-5555-4555-8555-555555555555";
const RAW_TOKEN_A = "pdv_valid_token_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const TOKEN_HASH_A = hashVisitorToken(RAW_TOKEN_A);

interface FakeDb {
  siteActive: boolean;
  domains: Array<{ hostname: string; allow_subdomains: boolean }>;
  sessionExpiresAt: string;
  sessionRevoked: boolean;
  sessionVisitorId: string;
  conversationOwner: Record<string, { workspaceId: string; siteId: string; visitorId: string }>;
  messages: Array<
    WidgetStreamMessageRow & {
      workspace_id: string;
      site_id: string;
      is_internal_note: boolean;
    }
  >;
  forceDuplicateQuery?: boolean;
}

function createFakeStreamAdmin(db: FakeDb): WidgetStreamAdminClient {
  return {
    from(table: string) {
      const filters: Array<{ op: "eq" | "gt" | "is"; col: string; val: unknown }> = [];
      const chain = {
        select() {
          return chain;
        },
        eq(col: string, val: unknown) {
          filters.push({ op: "eq", col, val });
          return chain;
        },
        gt(col: string, val: unknown) {
          filters.push({ op: "gt", col, val });
          return chain;
        },
        is(col: string, val: unknown) {
          filters.push({ op: "is", col, val });
          return chain;
        },
        order() {
          return chain;
        },
        limit() {
          return chain;
        },
        async maybeSingle() {
          const getEq = (col: string) => filters.find((f) => f.op === "eq" && f.col === col)?.val;
          if (table === "sites") {
            if (!db.siteActive || getEq("site_key") !== "pk_live_site_a_1234567890") {
              return { data: null, error: null };
            }
            return {
              data: {
                id: SITE_A,
                workspace_id: WS_A,
                status: "ACTIVE",
                workspaces: { status: "ACTIVE" },
                site_domains: db.domains,
              },
              error: null,
            };
          }
          if (table === "visitor_sessions") {
            const hash = getEq("token_hash");
            const gtNow = filters.find((f) => f.op === "gt" && f.col === "expires_at")?.val as
              string | undefined;
            if (
              hash !== TOKEN_HASH_A ||
              db.sessionRevoked ||
              (gtNow && db.sessionExpiresAt <= gtNow)
            ) {
              return { data: null, error: null };
            }
            return {
              data: {
                id: "sess-1",
                visitor_identity_id: db.sessionVisitorId,
                expires_at: db.sessionExpiresAt,
              },
              error: null,
            };
          }
          if (table === "conversations") {
            const id = String(getEq("id") ?? "");
            const rec = db.conversationOwner[id];
            if (
              !rec ||
              rec.workspaceId !== getEq("workspace_id") ||
              rec.siteId !== getEq("site_id") ||
              rec.visitorId !== getEq("visitor_identity_id")
            ) {
              return { data: null, error: null };
            }
            return { data: { id }, error: null };
          }
          return { data: null, error: null };
        },
        then(resolve: (res: { data: WidgetStreamMessageRow[]; error: null }) => void) {
          if (table !== "messages") {
            resolve({ data: [], error: null });
            return;
          }
          const getEq = (col: string) => filters.find((f) => f.op === "eq" && f.col === col)?.val;
          const gtSeq = filters.find((f) => f.op === "gt" && f.col === "seq_number")?.val as
            number | undefined;

          const matched = db.messages
            .filter(
              (m) =>
                m.workspace_id === getEq("workspace_id") &&
                m.site_id === getEq("site_id") &&
                m.conversation_id === getEq("conversation_id") &&
                m.is_internal_note === getEq("is_internal_note") &&
                (db.forceDuplicateQuery || gtSeq === undefined || m.seq_number > gtSeq),
            )
            .sort((a, b) => a.seq_number - b.seq_number)
            .map((m) => ({
              id: m.id,
              conversation_id: m.conversation_id,
              seq_number: m.seq_number,
              sender_type: m.sender_type,
              content: m.content,
              created_at: m.created_at,
            }));

          resolve({ data: matched, error: null });
        },
      };
      return chain;
    },
  };
}

function makeDefaultDb(): FakeDb {
  return {
    siteActive: true,
    domains: [{ hostname: "shop.example.com", allow_subdomains: false }],
    sessionExpiresAt: "2099-01-01T00:00:00.000Z",
    sessionRevoked: false,
    sessionVisitorId: VISITOR_A,
    conversationOwner: {
      [CONV_A]: { workspaceId: WS_A, siteId: SITE_A, visitorId: VISITOR_A },
      [CONV_OTHER]: { workspaceId: WS_A, siteId: SITE_A, visitorId: VISITOR_B },
    },
    messages: [
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-000000000001",
        workspace_id: WS_A,
        site_id: SITE_A,
        conversation_id: CONV_A,
        seq_number: 1,
        sender_type: "VISITOR",
        content: "Hi support!",
        is_internal_note: false,
        created_at: "2026-12-26T10:00:00.000Z",
      },
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-000000000002",
        workspace_id: WS_A,
        site_id: SITE_A,
        conversation_id: CONV_A,
        seq_number: 2,
        sender_type: "AGENT",
        content: "SECRET INTERNAL NOTE DO NOT LEAK",
        is_internal_note: true,
        created_at: "2026-12-26T10:00:05.000Z",
      },
    ],
  };
}

async function readStreamChunks(
  stream: ReadableStream<Uint8Array>,
  stopAfter: (accumulated: string) => boolean,
  abortController?: AbortController,
): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let output = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    output += decoder.decode(value, { stream: true });
    if (stopAfter(output)) {
      abortController?.abort();
      await reader.cancel();
      break;
    }
  }
  return output;
}

describe("Widget SSE Live Updates & Security", () => {
  it("delivers initial snapshot excluding internal notes and streams subsequent new messages live", async () => {
    const db = makeDefaultDb();
    const admin = createFakeStreamAdmin(db);
    const context = await authenticateWidgetStreamRequest({
      admin,
      siteKey: "pk_live_site_a_1234567890",
      conversationId: CONV_A,
      rawToken: RAW_TOKEN_A,
      originHeader: "https://shop.example.com",
    });

    const ac = new AbortController();
    const stream = createWidgetSseStream({
      admin,
      context,
      lastEventSeq: 0,
      signal: ac.signal,
      pollIntervalMs: 15,
      heartbeatIntervalMs: 5_000,
      maxDurationMs: 5_000,
    });

    // Inject a subsequent agent reply after stream starts
    setTimeout(() => {
      db.messages.push({
        id: "aaaaaaaa-aaaa-4aaa-8aaa-000000000003",
        workspace_id: WS_A,
        site_id: SITE_A,
        conversation_id: CONV_A,
        seq_number: 3,
        sender_type: "AGENT",
        content: "Hello! Checking your order now.",
        is_internal_note: false,
        created_at: "2026-12-26T10:01:00.000Z",
      });
    }, 25);

    const raw = await readStreamChunks(
      stream,
      (acc) => acc.includes("Checking your order now."),
      ac,
    );

    expect(raw).not.toContain("SECRET INTERNAL NOTE");
    const { frames } = parseSseFrames(raw);
    const snapshotFrame = frames.find((f) => f.event === "snapshot");
    const liveFrame = frames.find((f) => f.event === "message");

    expect(snapshotFrame).toBeDefined();
    expect(snapshotFrame?.id).toBe("1");
    expect(liveFrame).toBeDefined();
    expect(liveFrame?.id).toBe("3");
    expect(liveFrame?.data).toContain("Checking your order now.");
  });

  it("rejects unauthorized visitors, bad origins, and expired visitor tokens", async () => {
    const db = makeDefaultDb();
    const admin = createFakeStreamAdmin(db);

    await expect(
      authenticateWidgetStreamRequest({
        admin,
        siteKey: "pk_live_site_a_1234567890",
        conversationId: CONV_A,
        rawToken: null,
        originHeader: "https://shop.example.com",
      }),
    ).rejects.toMatchObject({ statusCode: 401 });

    await expect(
      authenticateWidgetStreamRequest({
        admin,
        siteKey: "pk_live_site_a_1234567890",
        conversationId: CONV_A,
        rawToken: RAW_TOKEN_A,
        originHeader: "https://evil.example.com",
      }),
    ).rejects.toMatchObject({ statusCode: 403 });

    db.sessionExpiresAt = "2020-01-01T00:00:00.000Z";
    await expect(
      authenticateWidgetStreamRequest({
        admin,
        siteKey: "pk_live_site_a_1234567890",
        conversationId: CONV_A,
        rawToken: RAW_TOKEN_A,
        originHeader: "https://shop.example.com",
      }),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it("emits session_expired and closes cleanly if visitor token is revoked mid-stream", async () => {
    const db = makeDefaultDb();
    const admin = createFakeStreamAdmin(db);
    const context = await authenticateWidgetStreamRequest({
      admin,
      siteKey: "pk_live_site_a_1234567890",
      conversationId: CONV_A,
      rawToken: RAW_TOKEN_A,
      originHeader: "https://shop.example.com",
    });

    const ac = new AbortController();
    const stream = createWidgetSseStream({
      admin,
      context,
      lastEventSeq: 0,
      signal: ac.signal,
      pollIntervalMs: 15,
      sessionRecheckIntervalMs: 10,
      maxDurationMs: 5_000,
    });

    setTimeout(() => {
      db.sessionRevoked = true;
    }, 20);

    const raw = await readStreamChunks(stream, (acc) => acc.includes("session_expired"), ac);
    const { frames } = parseSseFrames(raw);
    expect(frames.some((f) => f.event === "session_expired")).toBe(true);
  });

  it("reconciles missed messages on reconnection using Last-Event-ID without resending old ones", async () => {
    const db = makeDefaultDb();
    db.messages.push({
      id: "aaaaaaaa-aaaa-4aaa-8aaa-000000000004",
      workspace_id: WS_A,
      site_id: SITE_A,
      conversation_id: CONV_A,
      seq_number: 4,
      sender_type: "AGENT",
      content: "Missed while disconnected",
      is_internal_note: false,
      created_at: "2026-12-26T10:02:00.000Z",
    });

    const admin = createFakeStreamAdmin(db);
    const context = await authenticateWidgetStreamRequest({
      admin,
      siteKey: "pk_live_site_a_1234567890",
      conversationId: CONV_A,
      rawToken: RAW_TOKEN_A,
      originHeader: "https://shop.example.com",
    });

    const ac = new AbortController();
    const stream = createWidgetSseStream({
      admin,
      context,
      lastEventSeq: 1,
      signal: ac.signal,
      pollIntervalMs: 100,
      maxDurationMs: 5_000,
    });

    const raw = await readStreamChunks(stream, (acc) => acc.includes("event: synced"), ac);
    const { frames } = parseSseFrames(raw);

    expect(frames.some((f) => f.event === "snapshot")).toBe(false);
    const msgFrames = frames.filter((f) => f.event === "message");
    expect(msgFrames).toHaveLength(1);
    expect(msgFrames[0]?.id).toBe("4");
    expect(msgFrames[0]?.data).toContain("Missed while disconnected");
    expect(raw).not.toContain("Hi support!");
  });

  it("suppresses duplicate message events even if backend query returns already-delivered IDs", async () => {
    const db = makeDefaultDb();
    db.forceDuplicateQuery = true;
    const admin = createFakeStreamAdmin(db);
    const context = await authenticateWidgetStreamRequest({
      admin,
      siteKey: "pk_live_site_a_1234567890",
      conversationId: CONV_A,
      rawToken: RAW_TOKEN_A,
      originHeader: "https://shop.example.com",
    });

    const ac = new AbortController();
    const stream = createWidgetSseStream({
      admin,
      context,
      lastEventSeq: 0,
      signal: ac.signal,
      pollIntervalMs: 15,
      maxDurationMs: 80,
    });

    const raw = await readStreamChunks(stream, () => false, ac);
    const { frames } = parseSseFrames(raw);
    const duplicateMessageFrames = frames.filter((f) => f.event === "message");
    expect(duplicateMessageFrames).toHaveLength(0);
    expect(frames.some((f) => f.event === "reconnect")).toBe(true);
  });

  it("enforces strict cross-visitor and cross-tenant isolation on conversation subscriptions", async () => {
    const db = makeDefaultDb();
    const admin = createFakeStreamAdmin(db);

    // Visitor A trying to read Visitor B's conversation
    await expect(
      authenticateWidgetStreamRequest({
        admin,
        siteKey: "pk_live_site_a_1234567890",
        conversationId: CONV_OTHER,
        rawToken: RAW_TOKEN_A,
        originHeader: "https://shop.example.com",
      }),
    ).rejects.toMatchObject({ statusCode: 403 });

    // Unknown/different tenant site key
    await expect(
      authenticateWidgetStreamRequest({
        admin,
        siteKey: "pk_live_other_tenant_999999",
        conversationId: CONV_A,
        rawToken: RAW_TOKEN_A,
        originHeader: "https://shop.example.com",
      }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("validates Last-Event-ID strictly and enforces per-visitor concurrent connection cap with clean release", async () => {
    expect(parseLastEventSeq("42")).toBe(42);
    expect(parseLastEventSeq("10abc")).toBe(0);
    expect(parseLastEventSeq("-5")).toBe(0);
    expect(parseLastEventSeq("99999999999999999999999")).toBe(0);

    const db = makeDefaultDb();
    const admin = createFakeStreamAdmin(db);
    const context = await authenticateWidgetStreamRequest({
      admin,
      siteKey: "pk_live_site_a_1234567890",
      conversationId: CONV_A,
      rawToken: RAW_TOKEN_A,
      originHeader: "https://shop.example.com",
    });

    const ac1 = new AbortController();
    const ac2 = new AbortController();
    const s1 = createWidgetSseStream({
      admin,
      context,
      lastEventSeq: 0,
      signal: ac1.signal,
      maxConcurrentPerVisitor: 2,
      pollIntervalMs: 500,
      maxDurationMs: 5_000,
    });
    const s2 = createWidgetSseStream({
      admin,
      context,
      lastEventSeq: 0,
      signal: ac2.signal,
      maxConcurrentPerVisitor: 2,
      pollIntervalMs: 500,
      maxDurationMs: 5_000,
    });

    expect(getActiveVisitorStreamCount(`${SITE_A}:${VISITOR_A}`)).toBe(2);

    // 3rd simultaneous stream for same visitor exceeds cap -> 429 RATE_LIMITED
    expect(() =>
      createWidgetSseStream({
        admin,
        context,
        lastEventSeq: 0,
        signal: new AbortController().signal,
        maxConcurrentPerVisitor: 2,
      }),
    ).toThrow(/Too many concurrent live chat connections/);

    await s1.cancel();
    await s2.cancel();
    expect(getActiveVisitorStreamCount(`${SITE_A}:${VISITOR_A}`)).toBe(0);
  });
});
