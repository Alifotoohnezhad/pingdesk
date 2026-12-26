import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { hasSitePermission } from "@/config/permissions";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { assertMutationCsrf, requireTenantPermission } from "@/lib/security/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sendMessageDtoSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  try {
    const { id } = await context.params;
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const siteId = req.nextUrl.searchParams.get("siteId");
    const before = req.nextUrl.searchParams.get("before");
    const limit = Math.min(Math.max(Number(req.nextUrl.searchParams.get("limit") ?? 40), 1), 100);

    if (!workspaceId || !siteId) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "workspaceId and siteId are required.",
        statusCode: 400,
      });
    }

    const ctx = await requireTenantPermission({
      workspaceId,
      siteId,
      permission: "conversation:read_assigned",
    });

    const supabase = await createSupabaseServerClient();
    const canReadAll = hasSitePermission(
      ctx.siteRole ?? ctx.workspaceRole,
      "conversation:read_all",
    );
    let convCheck = supabase
      .from("conversations")
      .select("id")
      .eq("id", id)
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId);
    if (!canReadAll) {
      convCheck = convCheck.eq("assigned_agent_id", ctx.userId);
    }
    const { data: accessibleConv } = await convCheck.maybeSingle();
    if (!accessibleConv) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Conversation not found.",
        statusCode: 404,
      });
    }

    let query = supabase
      .from("messages")
      .select(
        "id, conversation_id, seq_number, sender_type, sender_user_id, content, is_internal_note, idempotency_key, created_at, message_attachments ( id, safe_file_name, detected_mime, byte_size, scan_status )",
      )
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId)
      .eq("conversation_id", id)
      .order("seq_number", { ascending: false })
      .limit(limit + 1);

    if (before) {
      query = query.lt("created_at", before);
    }

    const { data, error } = await query;
    if (error) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to load conversation messages.",
        statusCode: 500,
      });
    }

    const rows = data ?? [];
    const hasMore = rows.length > limit;
    const pageRows = (hasMore ? rows.slice(0, limit) : rows).reverse();
    const oldest = pageRows[0];

    return NextResponse.json(
      createSuccessResponse(pageRows, requestId, {
        nextCursor: hasMore && oldest ? (oldest.created_at as string) : null,
        hasMore,
      }),
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const { id } = await context.params;
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const siteId = req.nextUrl.searchParams.get("siteId");
    if (!workspaceId || !siteId) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "workspaceId and siteId are required.",
        statusCode: 400,
      });
    }

    const body: unknown = await req.json().catch(() => null);
    const parsed = sendMessageDtoSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid message payload.",
        statusCode: 400,
      });
    }

    const ctx = await requireTenantPermission({
      workspaceId,
      siteId,
      permission: parsed.data.isInternalNote ? "conversation:internal_note" : "conversation:reply",
    });

    const supabase = await createSupabaseServerClient();
    const canReadAll = hasSitePermission(
      ctx.siteRole ?? ctx.workspaceRole,
      "conversation:read_all",
    );
    let convCheck = supabase
      .from("conversations")
      .select("id, status")
      .eq("id", id)
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId);
    if (!canReadAll) {
      convCheck = convCheck.eq("assigned_agent_id", ctx.userId);
    }
    const { data: accessibleConv } = await convCheck.maybeSingle();
    if (!accessibleConv) {
      throw new AppError({
        code: "FORBIDDEN",
        message: "Access to this conversation is denied.",
        statusCode: 403,
      });
    }
    if (accessibleConv.status === "ARCHIVED") {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Cannot post messages to an archived conversation.",
        statusCode: 422,
      });
    }

    const { data: existing, error: existingErr } = await supabase
      .from("messages")
      .select(
        "id, conversation_id, seq_number, sender_type, sender_user_id, content, is_internal_note, idempotency_key, created_at",
      )
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId)
      .eq("conversation_id", id)
      .eq("idempotency_key", parsed.data.idempotencyKey)
      .maybeSingle();

    if (existingErr) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to check message idempotency.",
        statusCode: 500,
      });
    }

    if (existing) {
      return NextResponse.json(
        createSuccessResponse({ message: existing, deduplicated: true }, requestId),
      );
    }

    const { data: inserted, error: insertErr } = await supabase
      .from("messages")
      .insert({
        workspace_id: ctx.workspaceId,
        site_id: ctx.siteId,
        conversation_id: id,
        sender_type: "AGENT",
        sender_user_id: ctx.userId,
        content: parsed.data.content,
        is_internal_note: parsed.data.isInternalNote,
        idempotency_key: parsed.data.idempotencyKey,
      })
      .select(
        "id, conversation_id, seq_number, sender_type, sender_user_id, content, is_internal_note, idempotency_key, created_at",
      )
      .single();

    if (insertErr) {
      // Handle concurrent duplicate submission race on UNIQUE (conversation_id, idempotency_key)
      if (insertErr.code === "23505") {
        const { data: raced } = await supabase
          .from("messages")
          .select(
            "id, conversation_id, seq_number, sender_type, sender_user_id, content, is_internal_note, idempotency_key, created_at",
          )
          .eq("workspace_id", ctx.workspaceId)
          .eq("site_id", ctx.siteId)
          .eq("conversation_id", id)
          .eq("idempotency_key", parsed.data.idempotencyKey)
          .maybeSingle();
        if (raced) {
          return NextResponse.json(
            createSuccessResponse({ message: raced, deduplicated: true }, requestId),
          );
        }
      }
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to persist message.",
        statusCode: 500,
      });
    }

    if (!inserted) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to persist message.",
        statusCode: 500,
      });
    }

    // Conversation last_message_at, last_message_preview, first_response_at, and updated_at
    // are synchronized atomically inside PostgreSQL by trg_messages_sync_conversation.
    return NextResponse.json(
      createSuccessResponse({ message: inserted, deduplicated: false }, requestId),
      { status: 201 },
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
