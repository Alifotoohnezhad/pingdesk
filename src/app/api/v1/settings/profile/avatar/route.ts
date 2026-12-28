import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { enforceRateLimit } from "@/lib/rate-limit/distributed-limiter";
import { RATE_LIMIT_POLICIES } from "@/lib/rate-limit/rate-limiter";
import { assertAttachmentsEnabled } from "@/lib/security/attachment-gate";
import { validateUploadedFile } from "@/lib/security/file-validation";
import { assertMutationCsrf, requireAuthenticatedUser } from "@/lib/security/server-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const ATTACHMENTS_BUCKET = "attachments";
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2MB
const ALLOWED_AVATAR_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const user = await requireAuthenticatedUser();
    assertAttachmentsEnabled();

    const rl = await enforceRateLimit(RATE_LIMIT_POLICIES.UPLOAD_TENANT, `avatar:${user.userId}`);
    if (!rl.allowed) {
      return NextResponse.json(
        toSafeApiError(
          new AppError({
            code: "RATE_LIMITED",
            message: "Too many avatar upload attempts.",
            statusCode: 429,
          }),
          requestId,
        ).body,
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
      );
    }

    const formData = await req.formData();
    const fileEntry = formData.get("file");
    if (!(fileEntry instanceof File)) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Avatar image file is required.",
        statusCode: 400,
      });
    }

    const bytes = new Uint8Array(await fileEntry.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_AVATAR_BYTES) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Avatar image must be between 1 byte and 2MB.",
        statusCode: 400,
      });
    }

    const validated = validateUploadedFile({
      fileName: fileEntry.name,
      declaredMime: fileEntry.type || "application/octet-stream",
      bytes,
    });

    if (
      !validated.ok ||
      !validated.detectedMime ||
      !validated.extension ||
      !ALLOWED_AVATAR_MIMES.has(validated.detectedMime)
    ) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: validated.reason ?? "Only verified PNG, JPEG, or WebP avatar images are allowed.",
        statusCode: 400,
      });
    }

    const avatarPath = `avatars/${user.userId}/${crypto.randomUUID()}.${validated.extension}`;
    const admin = createSupabaseAdminClient();
    const { error: uploadErr } = await admin.storage
      .from(ATTACHMENTS_BUCKET)
      .upload(avatarPath, bytes, {
        contentType: validated.detectedMime,
        upsert: false,
      });

    if (uploadErr) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to upload avatar image.",
        statusCode: 500,
      });
    }

    const supabase = await createSupabaseServerClient();
    const { error: profileErr } = await supabase
      .from("profiles")
      .update({ avatar_path: avatarPath })
      .eq("id", user.userId);

    if (profileErr) {
      await admin.storage.from(ATTACHMENTS_BUCKET).remove([avatarPath]);
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to save avatar path to profile.",
        statusCode: 500,
      });
    }

    const { data: signed } = await admin.storage
      .from(ATTACHMENTS_BUCKET)
      .createSignedUrl(avatarPath, 300);

    return NextResponse.json(
      createSuccessResponse(
        {
          avatarPath,
          previewUrl: signed?.signedUrl ?? null,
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
