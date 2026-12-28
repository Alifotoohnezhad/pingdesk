import "server-only";
import { Resend } from "resend";
import { getServerEnv } from "@/config/env.server";
import { logEvent } from "@/lib/logging/logger";

export interface SendOtpEmailParams {
  readonly to: string;
  readonly otpCode: string;
  readonly purpose: "LOGIN_OTP" | "PASSWORD_RECOVERY" | "SIGNUP_VERIFY";
  readonly locale?: "fa" | "en";
}

export interface SendOtpEmailResult {
  readonly sent: boolean;
  readonly reason?: "NOT_CONFIGURED" | "SANDBOX_RECIPIENT_RESTRICTED" | "DELIVERY_FAILED";
}

/**
 * Dispatches 6-digit verification codes via Resend.
 * Raw OTP values are NEVER written to logs.
 */
export async function sendOtpEmail(params: SendOtpEmailParams): Promise<SendOtpEmailResult> {
  const env = getServerEnv();
  const isFa = (params.locale ?? "fa") === "fa";

  const subject =
    params.purpose === "LOGIN_OTP"
      ? isFa
        ? "کد تایید ورود به PingDesk"
        : "Your PingDesk Verification Code"
      : params.purpose === "SIGNUP_VERIFY"
        ? isFa
          ? "کد تایید ایمیل ثبت‌نام PingDesk"
          : "Verify Your PingDesk Email Address"
        : isFa
          ? "کد بازیابی رمز عبور PingDesk"
          : "Your PingDesk Password Recovery Code";

  const heading =
    params.purpose === "LOGIN_OTP"
      ? isFa
        ? "کد تایید ۶ رقمی ورود شما"
        : "Your 6-Digit Sign-In Code"
      : params.purpose === "SIGNUP_VERIFY"
        ? isFa
          ? "تایید مالکیت ایمیل ثبت‌نام"
          : "Verify Your Email Address"
        : isFa
          ? "کد بازیابی رمز عبور"
          : "Password Recovery Code";

  const subtitle = isFa
    ? "این کد یک‌بارمصرف است و تا ۵ دقیقه آینده اعتبار دارد. اگر شما این درخواست را ثبت نکرده‌اید، این ایمیل را نادیده بگیرید."
    : "This one-time code expires in 5 minutes. If you did not request this, you can safely ignore this email.";

  const html = `
    <div dir="${isFa ? "rtl" : "ltr"}" style="font-family:Tahoma,Arial,sans-serif;background:#090B10;color:#F3F4F6;padding:32px;border-radius:16px;max-width:480px;margin:0 auto;">
      <div style="font-size:18px;font-weight:800;color:#818CF8;margin-bottom:12px;">PingDesk</div>
      <h1 style="font-size:18px;margin:0 0 8px 0;color:#FFFFFF;">${heading}</h1>
      <p style="font-size:13px;line-height:1.7;color:#CBD5E1;margin:0 0 24px 0;">${subtitle}</p>
      <div dir="ltr" style="background:#171B26;border:1px solid #2E374D;border-radius:12px;padding:18px;text-align:center;font-family:monospace;font-size:28px;font-weight:800;letter-spacing:10px;color:#FFFFFF;">
        ${params.otpCode}
      </div>
    </div>
  `;

  if (!env.RESEND_API_KEY) {
    logEvent("warn", "email.resend_not_configured", {
      purpose: params.purpose,
      recipientDomain: params.to.split("@")[1] ?? "unknown",
    });
    return { sent: false, reason: "NOT_CONFIGURED" };
  }

  const resend = new Resend(env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: [params.to],
    subject,
    html,
  });

  if (error) {
    const errMessage = typeof error.message === "string" ? error.message : "";
    const isSandboxRestriction =
      /only send testing emails to your own email address|verify a domain/i.test(errMessage);
    logEvent("error", "email.resend_delivery_failed", {
      purpose: params.purpose,
      errorName: error.name,
      errorMessage: errMessage.slice(0, 240),
      recipientDomain: params.to.split("@")[1] ?? "unknown",
    });
    return {
      sent: false,
      reason: isSandboxRestriction ? "SANDBOX_RECIPIENT_RESTRICTED" : "DELIVERY_FAILED",
    };
  }

  logEvent("info", "email.otp_dispatched", {
    purpose: params.purpose,
    recipientDomain: params.to.split("@")[1] ?? "unknown",
  });
  return { sent: true };
}
