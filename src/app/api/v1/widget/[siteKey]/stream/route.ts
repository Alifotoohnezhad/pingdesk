import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, toSafeApiError } from "@/lib/errors/app-error";
import { hashVisitorToken } from "@/lib/security/visitor-token";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function GET(req: NextRequest, context: { params: Promise<{ siteKey: string }> }) {
  const requestId = crypto.randomUUID();
  try {
    const { siteKey } = await context.params;
    const conversationId = req.nextUrl.searchParams.get("conversationId");
    const authHeader = req.headers.get("authorization");
    const rawToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

    if (!conversationId || !rawToken) {
      throw new AppError({
        code: "UNAUTHORIZED",
        message: "Visitor authentication and conversationId are required.",
        statusCode: 401,
      });
    }

    const admin = createSupabaseAdminClient();
    const { data: site } = await admin
      .from("sites")
      .select("id")
      .eq("site_key", siteKey)
      .eq("is_active", true)
      .maybeSingle();

    if (!site) {
      throw new AppError({ code: "NOT_FOUND", message: "Site not found.", statusCode: 404 });
    }

    const tokenHash = hashVisitorToken(rawToken);
    const { data: session } = await admin
      .from("visitor_sessions")
      .select("visitor_identity_id")
      .eq("site_id", site.id)
      .eq("token_hash", tokenHash)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();

    if (!session) {
      throw new AppError({
        code: "UNAUTHORIZED",
        message: "Invalid or expired visitor session.",
        statusCode: 401,
      });
    }

    const { data: conv } = await admin
      .from("conversations")
      .select("id")
      .eq("id", conversationId)
      .eq("site_id", site.id)
      .eq("visitor_identity_id", session.visitor_identity_id)
      .maybeSingle();

    if (!conv) {
      throw new AppError({
        code: "FORBIDDEN",
        message: "Forbidden conversation.",
        statusCode: 403,
      });
    }

    const encoder = new TextEncoder();
    const { data: initialMessages } = await admin
      .from("messages")
      .select("id, sender_type, body, created_at")
      .eq("conversation_id", conversationId)
      .eq("site_id", site.id)
      .eq("is_internal_note", false)
      .order("created_at", { ascending: true })
      .limit(100);

    const stream = new ReadableStream({
      start(controller) {
        const snapshotPayload = JSON.stringify({
          type: "snapshot",
          messages: initialMessages ?? [],
        });
        controller.enqueue(encoder.encode(`event: snapshot\ndata: ${snapshotPayload}\n\n`));

        const heartbeat = setInterval(() => {
          try {
            controller.enqueue(encoder.encode(`: keep-alive ${Date.now()}\n\n`));
          } catch {
            clearInterval(heartbeat);
          }
        }, 15_000);

        req.signal.addEventListener("abort", () => {
          clearInterval(heartbeat);
          try {
            controller.close();
          } catch {
            // Stream already closed
          }
        });
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
