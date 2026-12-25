import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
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
    let query = supabase
      .from("messages")
      .select(
        "id, conversation_id, sender_type, sender_user_id, body, is_internal_note, idempotency_key, delivery_status, created_at, message_attachments ( id, file_name, mime_type, size_bytes, scan_status )",
      )
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId)
      .eq("conversation_id", id)
      .order("created_at", { ascending: false })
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

    const { data: existing } = await supabase
      .from("messages")
      .select(
        "id, conversation_id, sender_type, sender_user_id, body, is_internal_note, idempotency_key, delivery_status, created_at",
      )
      .eq("conversation_id", id)
      .eq("idempotency_key", parsed.data.idempotencyKey)
      .maybeSingle();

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
        sender_type: parsed.data.isInternalNote ? "INTERNAL_NOTE" : "AGENT",
        sender_user_id: ctx.userId,
        body: parsed.data.content,
        is_internal_note: parsed.data.isInternalNote,
        idempotency_key: parsed.data.idempotencyKey,
        delivery_status: "SENT",
      })
      .select(
        "id, conversation_id, sender_type, sender_user_id, body, is_internal_note, idempotency_key, delivery_status, created_at",
      )
      .single();

    if (insertErr || !inserted) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to persist message.",
        statusCode: 500,
      });
    }

    if (!parsed.data.isInternalNote) {
      await supabase
        .from("conversations")
        .update({
          last_message_at: inserted.created_at,
          last_message_preview: parsed.data.content.slice(0, 140),
          unread_count_agent: 0,
        })
        .eq("id", id)
        .eq("site_id", ctx.siteId);
    }

    return NextResponse.json(
      createSuccessResponse({ message: inserted, deduplicated: false }, requestId),
      { status: 201 },
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
