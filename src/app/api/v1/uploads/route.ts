import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { hasSitePermission } from "@/config/permissions";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { enforceRateLimit } from "@/lib/rate-limit/distributed-limiter";
import { RATE_LIMIT_POLICIES } from "@/lib/rate-limit/rate-limiter";
import { assertAttachmentsEnabled } from "@/lib/security/attachment-gate";
import { buildTenantStoragePath, validateUploadedFile } from "@/lib/security/file-validation";
import {
  assertMutationCsrf,
  requireAuthenticatedUser,
  requireTenantPermission,
} from "@/lib/security/server-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const ATTACHMENTS_BUCKET = "attachments";

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    await requireAuthenticatedUser();
    assertAttachmentsEnabled();

    const formData = await req.formData();
    const workspaceId = String(formData.get("workspaceId") ?? "");
    const siteId = String(formData.get("siteId") ?? "");
    const conversationId = String(formData.get("conversationId") ?? "");
    const fileEntry = formData.get("file");

    if (!workspaceId || !siteId || !conversationId || !(fileEntry instanceof File)) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "workspaceId, siteId, conversationId, and file are required.",
        statusCode: 400,
      });
    }

    const ctx = await requireTenantPermission({
      workspaceId,
      siteId,
      permission: "conversation:reply",
    });

    const resolvedSiteId = ctx.siteId ?? siteId;
    const rl = await enforceRateLimit(
      RATE_LIMIT_POLICIES.UPLOAD_TENANT,
      `${ctx.workspaceId}:${resolvedSiteId}`,
    );
    if (!rl.allowed) {
      return NextResponse.json(
        toSafeApiError(
          new AppError({
            code: "RATE_LIMITED",
            message: "Upload rate limit exceeded for this site.",
            statusCode: 429,
          }),
          requestId,
        ).body,
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
      );
    }

    const bytes = new Uint8Array(await fileEntry.arrayBuffer());
    const validated = validateUploadedFile({
      fileName: fileEntry.name,
      declaredMime: fileEntry.type || "application/octet-stream",
      bytes,
    });

    if (
      !validated.ok ||
      !validated.detectedMime ||
      !validated.extension ||
      !validated.safeFileName
    ) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: validated.reason ?? "Invalid attachment file.",
        statusCode: 400,
      });
    }

    const admin = createSupabaseAdminClient();

    // Verify site and workspace are strictly ACTIVE (blocks PAUSED / ARCHIVED / SUSPENDED)
    const { data: activeSite } = await admin
      .from("sites")
      .select("id, status, workspaces!inner ( status )")
      .eq("id", resolvedSiteId)
      .eq("workspace_id", ctx.workspaceId)
      .eq("status", "ACTIVE")
      .maybeSingle();

    const wsStatus = (activeSite?.workspaces as { status?: string } | null)?.status;
    if (!activeSite || wsStatus !== "ACTIVE") {
      throw new AppError({
        code: "FORBIDDEN",
        message: "Uploads are disabled because this site or workspace is not active.",
        statusCode: 403,
      });
    }

    // Verify conversation belongs to the authorized tenant and actor scope before accepting upload
    const { data: conversation, error: convErr } = await admin
      .from("conversations")
      .select("id, assigned_agent_id, status")
      .eq("id", conversationId)
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", resolvedSiteId)
      .maybeSingle();

    if (convErr || !conversation) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Conversation not found for this site.",
        statusCode: 404,
      });
    }

    const canReadAll = hasSitePermission(
      ctx.siteRole ?? ctx.workspaceRole,
      "conversation:read_all",
    );
    if (!canReadAll && conversation.assigned_agent_id !== ctx.userId) {
      throw new AppError({
        code: "FORBIDDEN",
        message: "Access to this conversation is denied.",
        statusCode: 403,
      });
    }
    if (conversation.status === "ARCHIVED") {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Cannot upload attachments to an archived conversation.",
        statusCode: 422,
      });
    }

    const storagePath = buildTenantStoragePath({
      workspaceId: ctx.workspaceId,
      siteId: resolvedSiteId,
      conversationId,
      extension: validated.extension,
    });

    const { error: uploadErr } = await admin.storage
      .from(ATTACHMENTS_BUCKET)
      .upload(storagePath, bytes, {
        contentType: validated.detectedMime,
        upsert: false,
      });

    if (uploadErr) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to store attachment securely.",
        statusCode: 500,
      });
    }

    const { data: attachment, error: attErr } = await admin
      .from("message_attachments")
      .insert({
        workspace_id: ctx.workspaceId,
        site_id: resolvedSiteId,
        conversation_id: conversationId,
        storage_path: storagePath,
        safe_file_name: validated.safeFileName,
        detected_mime: validated.detectedMime,
        byte_size: bytes.byteLength,
        scan_status: "PENDING_SCAN",
        uploaded_by_type: "AGENT",
      })
      .select("id, storage_path, safe_file_name, detected_mime, byte_size, scan_status")
      .single();

    if (attErr || !attachment) {
      await admin.storage.from(ATTACHMENTS_BUCKET).remove([storagePath]);
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to register attachment metadata.",
        statusCode: 500,
      });
    }

    const { error: outboxErr } = await admin.from("outbox_events").insert({
      workspace_id: ctx.workspaceId,
      event_type: "ATTACHMENT_MALWARE_SCAN",
      idempotency_key: `attachment_scan:${attachment.id as string}`,
      payload: {
        attachmentId: attachment.id,
        siteId: resolvedSiteId,
        conversationId,
        storagePath,
        fileName: validated.safeFileName,
        mimeType: validated.detectedMime,
        sizeBytes: bytes.byteLength,
      },
      status: "PENDING",
    });

    if (outboxErr) {
      // Clean up orphaned attachment row and Storage object so unscanned files never linger
      await admin
        .from("message_attachments")
        .delete()
        .eq("id", attachment.id)
        .eq("workspace_id", ctx.workspaceId)
        .eq("site_id", resolvedSiteId);
      await admin.storage.from(ATTACHMENTS_BUCKET).remove([storagePath]);
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to enqueue attachment security scan.",
        statusCode: 500,
      });
    }

    return NextResponse.json(
      createSuccessResponse(
        {
          attachmentId: attachment.id,
          storagePath: attachment.storage_path,
          fileName: attachment.safe_file_name,
          mimeType: attachment.detected_mime,
          sizeBytes: attachment.byte_size,
          scanStatus: attachment.scan_status,
        },
        requestId,
      ),
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, {
      status: safe.statusCode,
      headers: { "Cache-Control": "no-store" },
    });
  }
}

export async function GET(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const siteId = req.nextUrl.searchParams.get("siteId");
    const attachmentId = req.nextUrl.searchParams.get("attachmentId");

    if (!workspaceId || !siteId || !attachmentId) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "workspaceId, siteId, and attachmentId are required.",
        statusCode: 400,
      });
    }

    const ctx = await requireTenantPermission({
      workspaceId,
      siteId,
      permission: "conversation:read_assigned",
    });

    const supabase = await createSupabaseServerClient();
    const { data: att } = await supabase
      .from("message_attachments")
      .select("id, conversation_id, storage_path, scan_status")
      .eq("id", attachmentId)
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId)
      .maybeSingle();

    if (!att) {
      throw new AppError({ code: "NOT_FOUND", message: "Attachment not found.", statusCode: 404 });
    }

    const canReadAll = hasSitePermission(
      ctx.siteRole ?? ctx.workspaceRole,
      "conversation:read_all",
    );
    if (!canReadAll) {
      const { data: assignedConv } = await supabase
        .from("conversations")
        .select("id")
        .eq("id", att.conversation_id)
        .eq("workspace_id", ctx.workspaceId)
        .eq("site_id", ctx.siteId)
        .eq("assigned_agent_id", ctx.userId)
        .maybeSingle();
      if (!assignedConv) {
        throw new AppError({
          code: "FORBIDDEN",
          message: "Access to this attachment is denied.",
          statusCode: 403,
        });
      }
    }

    // Fail-closed download gate: ONLY CLEAN attachments may ever receive a signed URL
    if (att.scan_status === "PENDING_SCAN") {
      throw new AppError({
        code: "CONFLICT",
        message: "Attachment is pending security verification and cannot be downloaded yet.",
        statusCode: 409,
      });
    }

    if (att.scan_status !== "CLEAN") {
      throw new AppError({
        code: "FORBIDDEN",
        message: "Attachment blocked by security scanner.",
        statusCode: 403,
      });
    }

    // Do not allow downloading attachments while real antivirus scanning is disabled
    assertAttachmentsEnabled();

    const admin = createSupabaseAdminClient();
    const { data: signed, error: signErr } = await admin.storage
      .from(ATTACHMENTS_BUCKET)
      .createSignedUrl(att.storage_path as string, 60);

    if (signErr || !signed) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Could not issue signed download URL.",
        statusCode: 500,
      });
    }

    return NextResponse.json(
      createSuccessResponse({ signedUrl: signed.signedUrl, expiresInSeconds: 60 }, requestId),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, {
      status: safe.statusCode,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
