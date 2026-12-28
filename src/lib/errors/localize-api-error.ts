import type { Locale } from "@/types/domain";
import { getAttachmentsTemporarilyUnavailableMessage } from "@/lib/security/attachment-messages";

export interface ApiErrorShape {
  readonly code?: string | undefined;
  readonly message?: string | undefined;
}

const KNOWN_MESSAGE_FA: ReadonlyArray<readonly [RegExp, string]> = [
  [/invalid email or password/i, "ایمیل یا رمز عبور نادرست است."],
  [/invalid login credentials/i, "ایمیل یا رمز عبور نادرست است."],
  [
    /unable to complete registration/i,
    "امکان ثبت‌نام با این مشخصات وجود ندارد. لطفاً ایمیل و رمز عبور را بررسی کنید.",
  ],
  [
    /please check your registration details/i,
    "لطفاً اطلاعات ثبت‌نام (نام، ایمیل و رمز عبور) را بررسی کنید.",
  ],
  [/invalid email or password format/i, "فرمت ایمیل یا رمز عبور معتبر نیست."],
  [
    /too many registration attempts/i,
    "تعداد تلاش‌های ثبت‌نام بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.",
  ],
  [
    /too many login attempts/i,
    "تعداد تلاش‌های ورود بیش از حد مجاز است. لطفاً چند دقیقه بعد دوباره تلاش کنید.",
  ],
  [
    /too many invalid attempts/i,
    "تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً دوباره وارد شوید.",
  ],
  [/too many messages sent/i, "تعداد پیام‌های ارسالی بیش از حد مجاز است. لطفاً لحظه‌ای صبر کنید."],
  [/invalid or expired verification code/i, "کد تأیید واردشده نادرست یا منقضی شده است."],
  [
    /verification challenge expired or invalid/i,
    "کد تأیید منقضی شده یا نامعتبر است. لطفاً دوباره درخواست دهید.",
  ],
  [/verification session expired/i, "نشست تأیید منقضی شده است. لطفاً دوباره وارد شوید."],
  [/invalid or expired recovery code/i, "کد بازیابی رمز عبور نادرست یا منقضی شده است."],
  [/recovery code expired or invalid/i, "کد بازیابی منقضی شده یا نامعتبر است."],
  [/visitor session expired/i, "نشست گفتگوی شما منقضی شده است. لطفاً دوباره پیام ارسال کنید."],
  [/origin is not authorized/i, "این دامنه مجوز استفاده از این ویجت را ندارد."],
  [/site not found/i, "سایت مورد نظر یافت نشد یا غیرفعال است."],
  [/conversation not found/i, "گفتگوی مورد نظر یافت نشد."],
  [
    /version conflict|modified by another/i,
    "این مورد هم‌زمان توسط کاربر دیگری تغییر کرده است. لطفاً صفحه را همگام‌سازی کنید.",
  ],
  [/already accepted/i, "این دعوت‌نامه قبلاً استفاده شده است."],
  [/email.*mismatch|different email/i, "ایمیل حساب کاربری شما با ایمیل دعوت‌نامه مطابقت ندارد."],
  [/expired/i, "مهلت زمانی این درخواست به پایان رسیده است."],
  [/csrf|origin/i, "درخواست به دلیل محدودیت امنیتی مبدا (CSRF) رد شد. لطفاً صفحه را بازنشانی کنید."],
  [
    /slug.*exists|already exists|duplicate/i,
    "این شناسه یا مقدار قبلاً ثبت شده است. لطفاً مقدار دیگری انتخاب کنید.",
  ],
  [
    /sandbox.*resend|own email address|verify a domain/i,
    "سرویس ایمیل در حالت آزمایشی (onboarding@resend.dev) فقط می‌تواند به ایمیل مالک حساب Resend کد بفرستد. یا با همان ایمیل Resend خودت ثبت‌نام کن یا در Resend یک دامنه تأیید کن.",
  ],
  [
    /email.*not configured|resend.*not configured/i,
    "سرویس ارسال ایمیل (RESEND_API_KEY) در سرور پیکربندی نشده است.",
  ],
  [
    /failed to send.*verification.*email|email delivery failed/i,
    "ارسال ایمیل کد تأیید ۶ رقمی ناموفق بود. لطفاً آدرس ایمیل و تنظیمات Resend را بررسی کنید.",
  ],
  [/temporarily unavailable|antivirus/i, getAttachmentsTemporarilyUnavailableMessage("fa")],
  [/unexpected internal error/i, "خطای داخلی سرور رخ داد. لطفاً لحظاتی دیگر دوباره تلاش کنید."],
];

const CODE_MESSAGES: Readonly<Record<string, Readonly<{ fa: string; en: string }>>> = {
  UNAUTHORIZED: {
    fa: "احراز هویت ناموفق بود یا نشست شما منقضی شده است.",
    en: "Authentication failed or your session has expired.",
  },
  FORBIDDEN: {
    fa: "شما مجوز انجام این عملیات را ندارید.",
    en: "You do not have permission to perform this action.",
  },
  NOT_FOUND: {
    fa: "مورد درخواستی یافت نشد.",
    en: "The requested resource was not found.",
  },
  CONFLICT: {
    fa: "تداخل در نسخه اطلاعات رخ داد. لطفاً اطلاعات را مجدداً بارگذاری کنید.",
    en: "A version conflict occurred. Please refresh and try again.",
  },
  RATE_LIMITED: {
    fa: "تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.",
    en: "Too many requests. Please wait a moment and try again.",
  },
  VALIDATION_ERROR: {
    fa: "اطلاعات واردشده معتبر نیست. لطفاً فیلدها را بررسی کنید.",
    en: "The submitted data is invalid. Please check your inputs.",
  },
  BAD_REQUEST: {
    fa: "درخواست نامعتبر است. لطفاً اطلاعات ورودی را بررسی کنید.",
    en: "Invalid request. Please review your details and try again.",
  },
  PAYLOAD_TOO_LARGE: {
    fa: "حجم داده‌های ارسالی بیش از حد مجاز است.",
    en: "The submitted payload exceeds the allowed size limit.",
  },
  UNSUPPORTED_MEDIA_TYPE: {
    fa: "فرمت فایل یا داده ارسالی پشتیبانی نمی‌شود.",
    en: "Unsupported media or file type.",
  },
  ATTACHMENTS_DISABLED: {
    fa: getAttachmentsTemporarilyUnavailableMessage("fa"),
    en: getAttachmentsTemporarilyUnavailableMessage("en"),
  },
  EMAIL_DELIVERY_FAILED: {
    fa: "ارسال ایمیل کد تأیید ۶ رقمی ناموفق بود. در حالت آزمایشی Resend فقط ایمیل مالک اکانت Resend کد را دریافت می‌کند.",
    en: "Failed to deliver the 6-digit verification email. In Resend sandbox mode, only the Resend account owner's email can receive emails.",
  },
  INTERNAL_ERROR: {
    fa: "خطای داخلی سرور رخ داد. لطفاً لحظاتی دیگر دوباره تلاش کنید.",
    en: "An unexpected server error occurred. Please try again shortly.",
  },
};

/**
 * Localizes backend API error responses strictly according to the active UI locale (`fa` | `en`).
 * Guarantees English server strings never leak raw into Persian alerts/toasts.
 */
export function localizeApiError(
  error: ApiErrorShape | null | undefined,
  locale: Locale,
  fallback?: Readonly<{ fa: string; en: string }>,
): string {
  const code = error?.code?.trim().toUpperCase();
  const rawMessage = error?.message?.trim() ?? "";

  if (code === "ATTACHMENTS_DISABLED") {
    return getAttachmentsTemporarilyUnavailableMessage(locale);
  }

  if (locale === "en") {
    if (rawMessage.length > 0) return rawMessage;
    if (code && CODE_MESSAGES[code]) return CODE_MESSAGES[code].en;
    return fallback?.en ?? CODE_MESSAGES.INTERNAL_ERROR!.en;
  }

  // Persian (fa): if the message already contains Persian characters, use it directly
  if (/[\u0600-\u06FF]/.test(rawMessage)) {
    return rawMessage;
  }

  // Match known backend English messages to accurate natural Persian equivalents
  for (const [pattern, faText] of KNOWN_MESSAGE_FA) {
    if (pattern.test(rawMessage)) {
      return faText;
    }
  }

  // Fallback to canonical Persian message for the machine-readable error code
  if (code && CODE_MESSAGES[code]) {
    return CODE_MESSAGES[code].fa;
  }

  return fallback?.fa ?? CODE_MESSAGES.INTERNAL_ERROR!.fa;
}
