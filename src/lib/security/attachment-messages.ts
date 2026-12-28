import type { Locale } from "@/types/domain";

export const ATTACHMENTS_DISABLED_CODE = "ATTACHMENTS_DISABLED" as const;

export const ATTACHMENTS_UNAVAILABLE_MESSAGES: Readonly<Record<Locale, string>> = {
  fa: "ارسال و دانلود فایل پیوست تا زمان اتصال موتور آنتی‌ویروس واقعی به‌طور موقت غیرفعال است.",
  en: "File attachments and uploads are temporarily unavailable until real antivirus scanning is enabled.",
};

/**
 * Shared localized UI notice explaining temporary attachment deactivation.
 * Safe for both Server and Client Components (no server secrets imported).
 */
export function getAttachmentsTemporarilyUnavailableMessage(locale: Locale): string {
  return ATTACHMENTS_UNAVAILABLE_MESSAGES[locale];
}
