import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { buildTenantStoragePath, validateUploadedFile } from "@/lib/security/file-validation";
import { assertMutationCsrf, requireTenantPermission } from "@/lib/security/server-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const ATTACHMENTS_BUCKET = "attachments";

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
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

    const storagePath = buildTenantStoragePath({
      workspaceId: ctx.workspaceId,
      siteId: ctx.siteId ?? siteId,
      conversationId,
      extension: validated.extension,
    });

    const admin = createSupabaseAdminClient();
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

    await admin.from("outbox_events").insert({
      workspace_id: ctx.workspaceId,
      site_id: ctx.siteId,
      event_type: "ATTACHMENT_MALWARE_SCAN",
      payload: {
        storagePath,
        mimeType: validated.detectedMime,
        sizeBytes: bytes.byteLength,
        conversationId,
      },
      status: "PENDING",
    });

    return NextResponse.json(
      createSuccessResponse(
        {
          storagePath,
          fileName: validated.safeFileName,
          mimeType: validated.detectedMime,
          sizeBytes: bytes.byteLength,
          scanStatus: "PENDING_SCAN",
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
      .select("id, storage_path, scan_status")
      .eq("id", attachmentId)
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", ctx.siteId)
      .maybeSingle();

    if (!att) {
      throw new AppError({ code: "NOT_FOUND", message: "Attachment not found.", statusCode: 404 });
    }

    if (att.scan_status === "INFECTED") {
      throw new AppError({
        code: "FORBIDDEN",
        message: "Attachment blocked by malware scanner.",
        statusCode: 403,
      });
    }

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
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
