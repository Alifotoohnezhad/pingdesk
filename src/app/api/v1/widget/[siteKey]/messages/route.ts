import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { enforceRateLimit } from "@/lib/rate-limit/distributed-limiter";
import { RATE_LIMIT_POLICIES } from "@/lib/rate-limit/rate-limiter";
import { isOriginAllowedForSite, normalizeHostname } from "@/lib/security/domain-validator";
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
      .select(
        "id, workspace_id, status, workspaces!inner ( status ), site_domains ( hostname, allow_subdomains )",
      )
      .eq("site_key", siteKey)
      .eq("status", "ACTIVE")
      .maybeSingle();

    const wsStatus = (site?.workspaces as { status?: string } | null)?.status;
    if (!site || wsStatus !== "ACTIVE") {
      throw new AppError({ code: "NOT_FOUND", message: "Site not found.", statusCode: 404 });
    }

    const originHeader = req.headers.get("origin") ?? req.headers.get("referer");
    const rules = (Array.isArray(site.site_domains) ? site.site_domains : []) as Array<{
      hostname: string;
      allow_subdomains: boolean;
    }>;

    if (rules.length > 0) {
      const allowed = isOriginAllowedForSite({
        originOrHost: originHeader,
        rules: rules.map((r) => ({
          hostname: r.hostname,
          allowSubdomains: r.allow_subdomains,
        })),
        allowLocalhostInDev: process.env.NODE_ENV !== "production",
      });

      if (!allowed) {
        throw new AppError({
          code: "FORBIDDEN",
          message: "Origin is not authorized for this widget.",
          statusCode: 403,
        });
      }
    }

    const resolvedOriginHost =
      normalizeHostname(originHeader ?? "") ??
      normalizeHostname(req.headers.get("host") ?? "") ??
      "unknown";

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

      const { error: sessionErr } = await admin.from("visitor_sessions").insert({
        workspace_id: site.workspace_id,
        site_id: site.id,
        visitor_identity_id: visitorIdentityId,
        token_hash: pair.tokenHash,
        origin_host: resolvedOriginHost,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      });

      if (sessionErr) {
        throw new AppError({
          code: "INTERNAL_ERROR",
          message: "Could not initialize visitor session.",
          statusCode: 500,
        });
      }
    }

    let conversationId = parsed.data.conversationId;
    if (conversationId) {
      const { data: ownedConv } = await admin
        .from("conversations")
        .select("id")
        .eq("id", conversationId)
        .eq("workspace_id", site.workspace_id)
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
      let validatedDepartmentId: string | null = null;
      if (parsed.data.departmentId) {
        const { data: dept } = await admin
          .from("departments")
          .select("id")
          .eq("id", parsed.data.departmentId)
          .eq("workspace_id", site.workspace_id)
          .eq("site_id", site.id)
          .eq("is_enabled", true)
          .maybeSingle();
        if (dept) {
          validatedDepartmentId = dept.id as string;
        }
      }

      const { data: createdConv, error: convErr } = await admin
        .from("conversations")
        .insert({
          workspace_id: site.workspace_id,
          site_id: site.id,
          visitor_identity_id: visitorIdentityId,
          department_id: validatedDepartmentId,
          status: "OPEN",
          priority: "NORMAL",
          subject: parsed.data.content.slice(0, 70),
          current_page_url: parsed.data.currentPageUrl ?? null,
          last_message_preview: parsed.data.content.slice(0, 140),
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

    const { data: existingMsg, error: existingErr } = await admin
      .from("messages")
      .select("id, conversation_id, seq_number, sender_type, content, created_at")
      .eq("workspace_id", site.workspace_id)
      .eq("site_id", site.id)
      .eq("conversation_id", conversationId)
      .eq("idempotency_key", parsed.data.idempotencyKey)
      .maybeSingle();

    if (existingErr) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to verify message idempotency.",
        statusCode: 500,
      });
    }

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
        content: parsed.data.content,
        is_internal_note: false,
        idempotency_key: parsed.data.idempotencyKey,
      })
      .select("id, conversation_id, seq_number, sender_type, content, created_at")
      .single();

    if (msgErr) {
      if (msgErr.code === "23505") {
        const { data: racedMsg } = await admin
          .from("messages")
          .select("id, conversation_id, seq_number, sender_type, content, created_at")
          .eq("workspace_id", site.workspace_id)
          .eq("site_id", site.id)
          .eq("conversation_id", conversationId)
          .eq("idempotency_key", parsed.data.idempotencyKey)
          .maybeSingle();
        if (racedMsg) {
          return NextResponse.json(
            createSuccessResponse(
              {
                conversationId,
                message: racedMsg,
                visitorToken: issuedVisitorToken,
                deduplicated: true,
              },
              requestId,
            ),
          );
        }
      }
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to deliver message.",
        statusCode: 500,
      });
    }

    if (!message) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to deliver message.",
        statusCode: 500,
      });
    }

    // Conversation last_message_at, last_message_preview, and updated_at are synced
    // atomically inside PostgreSQL by trg_messages_sync_conversation on message INSERT.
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
