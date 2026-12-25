import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { enforceRateLimit } from "@/lib/rate-limit/distributed-limiter";
import { RATE_LIMIT_POLICIES } from "@/lib/rate-limit/rate-limiter";
import { extractClientIp } from "@/lib/security/server-auth";
import { generateVisitorTokenPair, hashVisitorToken } from "@/lib/security/visitor-token";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { visitorMessageDtoSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

export async function POST(req: NextRequest, context: { params: Promise<{ siteKey: string }> }) {
  const requestId = crypto.randomUUID();
  try {
    const { siteKey } = await context.params;
    const ip = extractClientIp(req);
    const rate = await enforceRateLimit(
      RATE_LIMIT_POLICIES.WIDGET_MESSAGE_VISITOR,
      `widget:${siteKey}:${ip}`,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        toSafeApiError(
          new AppError({
            code: "RATE_LIMITED",
            message: "Too many messages sent. Please wait a moment.",
            statusCode: 429,
          }),
          requestId,
        ).body,
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
      );
    }

    const body: unknown = await req.json().catch(() => null);
    const parsed = visitorMessageDtoSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid message content.",
        statusCode: 400,
      });
    }

    const admin = createSupabaseAdminClient();
    const { data: site } = await admin
      .from("sites")
      .select("id, workspace_id")
      .eq("site_key", siteKey)
      .eq("is_active", true)
      .maybeSingle();

    if (!site) {
      throw new AppError({ code: "NOT_FOUND", message: "Site not found.", statusCode: 404 });
    }

    const authHeader = req.headers.get("authorization");
    const providedToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

    let visitorIdentityId: string;
    let issuedVisitorToken: string | null = null;

    if (providedToken) {
      const tokenHash = hashVisitorToken(providedToken);
      const { data: session } = await admin
        .from("visitor_sessions")
        .select("visitor_identity_id, expires_at")
        .eq("site_id", site.id)
        .eq("token_hash", tokenHash)
        .is("revoked_at", null)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();

      if (!session) {
        throw new AppError({
          code: "UNAUTHORIZED",
          message: "Visitor session expired. Please refresh the chat widget.",
          statusCode: 401,
        });
      }
      visitorIdentityId = session.visitor_identity_id as string;
    } else {
      const { data: identity, error: idErr } = await admin
        .from("visitor_identities")
        .insert({
          workspace_id: site.workspace_id,
          site_id: site.id,
          display_name: parsed.data.visitorName ?? "بازدیدکننده مهمان",
          email: parsed.data.visitorEmail ?? null,
          metadata: parsed.data.currentPageUrl
            ? { currentPageUrl: parsed.data.currentPageUrl }
            : {},
        })
        .select("id")
        .single();

      if (idErr || !identity) {
        throw new AppError({
          code: "INTERNAL_ERROR",
          message: "Could not initialize visitor session.",
          statusCode: 500,
        });
      }

      visitorIdentityId = identity.id as string;
      const pair = generateVisitorTokenPair();
      issuedVisitorToken = pair.rawToken;

      await admin.from("visitor_sessions").insert({
        workspace_id: site.workspace_id,
        site_id: site.id,
        visitor_identity_id: visitorIdentityId,
        token_hash: pair.tokenHash,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      });
    }

    let conversationId = parsed.data.conversationId;
    if (conversationId) {
      const { data: ownedConv } = await admin
        .from("conversations")
        .select("id")
        .eq("id", conversationId)
        .eq("site_id", site.id)
        .eq("visitor_identity_id", visitorIdentityId)
        .maybeSingle();

      if (!ownedConv) {
        throw new AppError({
          code: "FORBIDDEN",
          message: "Access to this conversation is denied.",
          statusCode: 403,
        });
      }
    } else {
      const { data: createdConv, error: convErr } = await admin
        .from("conversations")
        .insert({
          workspace_id: site.workspace_id,
          site_id: site.id,
          visitor_identity_id: visitorIdentityId,
          department_id: parsed.data.departmentId ?? null,
          status: "OPEN",
          priority: "NORMAL",
          subject: parsed.data.content.slice(0, 70),
          last_message_preview: parsed.data.content.slice(0, 140),
          unread_count_agent: 1,
        })
        .select("id")
        .single();

      if (convErr || !createdConv) {
        throw new AppError({
          code: "INTERNAL_ERROR",
          message: "Failed to start conversation.",
          statusCode: 500,
        });
      }
      conversationId = createdConv.id as string;
    }

    const { data: existingMsg } = await admin
      .from("messages")
      .select("id, conversation_id, sender_type, body, created_at")
      .eq("conversation_id", conversationId)
      .eq("idempotency_key", parsed.data.idempotencyKey)
      .maybeSingle();

    if (existingMsg) {
      return NextResponse.json(
        createSuccessResponse(
          {
            conversationId,
            message: existingMsg,
            visitorToken: issuedVisitorToken,
            deduplicated: true,
          },
          requestId,
        ),
      );
    }

    const { data: message, error: msgErr } = await admin
      .from("messages")
      .insert({
        workspace_id: site.workspace_id,
        site_id: site.id,
        conversation_id: conversationId,
        sender_type: "VISITOR",
        body: parsed.data.content,
        is_internal_note: false,
        idempotency_key: parsed.data.idempotencyKey,
        delivery_status: "SENT",
      })
      .select("id, conversation_id, sender_type, body, created_at")
      .single();

    if (msgErr || !message) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to deliver message.",
        statusCode: 500,
      });
    }

    await admin
      .from("conversations")
      .update({
        last_message_at: message.created_at,
        last_message_preview: parsed.data.content.slice(0, 140),
      })
      .eq("id", conversationId)
      .eq("site_id", site.id);

    return NextResponse.json(
      createSuccessResponse(
        {
          conversationId,
          message,
          visitorToken: issuedVisitorToken,
          deduplicated: false,
        },
        requestId,
      ),
      { status: 201 },
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
