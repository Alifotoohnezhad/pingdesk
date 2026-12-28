import "server-only";
import { AppError } from "@/lib/errors/app-error";
import { ATTACHMENTS_DISABLED_CODE } from "@/lib/security/attachment-messages";

/**
 * Server-side feature gate controlling attachment upload and download availability.
 * Defaults to FALSE (fail-closed) until a real antivirus/malware scanning engine
 * (e.g. ClamAV or a verified cloud AV scanner) is integrated and explicitly enabled
 * via the server-only environment variable `ATTACHMENTS_ANTIVIRUS_ENABLED=true`.
 *
 * MIME checks, Magic Bytes validation, and EICAR signature checks are structural
 * validation controls only and are NOT treated as a replacement for antivirus scanning.
 */
export function isAttachmentAntivirusEnabled(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return env.ATTACHMENTS_ANTIVIRUS_ENABLED?.trim().toLowerCase() === "true";
}

export function assertAttachmentsEnabled(
  env: Readonly<Record<string, string | undefined>> = process.env,
): void {
  if (!isAttachmentAntivirusEnabled(env)) {
    throw new AppError({
      code: ATTACHMENTS_DISABLED_CODE,
      message:
        "File attachments are temporarily unavailable until real antivirus scanning is enabled.",
      statusCode: 503,
    });
  }
}
