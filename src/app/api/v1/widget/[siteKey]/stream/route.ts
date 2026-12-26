import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, toSafeApiError } from "@/lib/errors/app-error";
import { enforceRateLimit } from "@/lib/rate-limit/distributed-limiter";
import { RATE_LIMIT_POLICIES } from "@/lib/rate-limit/rate-limiter";
import { extractClientIp } from "@/lib/security/server-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  authenticateWidgetStreamRequest,
  createWidgetSseStream,
  parseLastEventSeq,
} from "@/lib/widget/sse-stream";

export const runtime = "nodejs";

export async function GET(req: NextRequest, context: { params: Promise<{ siteKey: string }> }) {
  const requestId = crypto.randomUUID();
  try {
    const { siteKey } = await context.params;
    const ip = extractClientIp(req);
    const rate = await enforceRateLimit(
      RATE_LIMIT_POLICIES.WIDGET_STREAM_IP,
      `stream:${siteKey}:${ip}`,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        toSafeApiError(
          new AppError({
            code: "RATE_LIMITED",
            message: "Too many live stream requests. Please wait a moment.",
            statusCode: 429,
          }),
          requestId,
        ).body,
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
      );
    }

    const conversationId = req.nextUrl.searchParams.get("conversationId");
    const authHeader = req.headers.get("authorization");
    const rawToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
    const originHeader = req.headers.get("origin") ?? req.headers.get("referer");
    const lastEventSeq = parseLastEventSeq(
      req.headers.get("last-event-id") ?? req.nextUrl.searchParams.get("afterSeq"),
    );

    const admin = createSupabaseAdminClient();
    const streamContext = await authenticateWidgetStreamRequest({
      admin,
      siteKey,
      conversationId,
      rawToken,
      originHeader,
    });

    const stream = createWidgetSseStream({
      admin,
      context: streamContext,
      lastEventSeq,
      signal: req.signal,
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
