"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, MailOpen, ShieldCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/DataDisplay";
import { localizeApiError } from "@/lib/errors/localize-api-error";

interface InvitationPreview {
  readonly status:
    "VALID" | "NOT_FOUND" | "EXPIRED" | "REVOKED" | "ALREADY_ACCEPTED" | "TENANT_INACTIVE";
  readonly role?: string | null;
  readonly maskedEmail?: string | null;
  readonly workspaceName?: string | null;
  readonly workspaceSlug?: string | null;
  readonly siteName?: string | null;
  readonly expiresAt?: string | null;
}

export default function InvitationAcceptancePage({
  params,
}: {
  readonly params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const router = useRouter();
  const { locale, t, pushToast } = useApp();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [acceptedSlug, setAcceptedSlug] = useState<string | null>(null);

  const inspectToken = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/v1/team/invitations/accept?token=${encodeURIComponent(token)}`,
        { cache: "no-store" },
      );
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        data?: InvitationPreview;
        error?: { code?: string; message?: string };
      };
      if (json.data?.status) {
        setPreview(json.data);
      } else {
        setPreview({ status: "NOT_FOUND" });
        if (json.error) {
          setErrorMsg(
            localizeApiError(json.error, locale, {
              fa: "دعوت‌نامه نامعتبر یا یافت نشد.",
              en: "Invitation is invalid or not found.",
            }),
          );
        }
      }
    } catch {
      setErrorMsg(t("خطا در بررسی اعتبار دعوت‌نامه.", "Failed to verify invitation token."));
      setPreview(null);
    } finally {
      setLoading(false);
    }
  }, [token, locale, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void inspectToken();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [inspectToken]);

  const handleAccept = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/team/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        data?: { accepted?: boolean; workspaceSlug?: string };
        error?: { code?: string; message?: string };
      };

      if (res.status === 401) {
        pushToast({
          title: t(
            "ابتدا با ایمیل دعوت‌شده وارد حساب خود شوید",
            "Sign in with the invited email first",
          ),
          variant: "info",
        });
        router.push(`/login?next=${encodeURIComponent(`/invitations/${token}`)}`);
        return;
      }

      if (!res.ok || !json.success || !json.data?.accepted) {
        const msg = localizeApiError(json.error, locale, {
          fa: "پذیرش دعوت‌نامه ناموفق بود.",
          en: "Unable to accept invitation.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }

      const targetSlug = json.data.workspaceSlug ?? "";
      setAcceptedSlug(targetSlug);
      pushToast({
        title: t("عضویت شما با موفقیت فعال شد!", "Invitation accepted — membership active!"),
        variant: "success",
      });
      if (targetSlug) {
        router.push(`/w/${targetSlug}`);
      }
    } catch {
      const msg = t("خطای شبکه هنگام پذیرش دعوت‌نامه.", "Network error accepting invitation.");
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
    } finally {
      setSubmitting(false);
    }
  };

  const isValid = preview?.status === "VALID";

  const statusText = () => {
    switch (preview?.status) {
      case "VALID":
        return t("دعوت‌نامه معتبر", "Valid Invitation");
      case "EXPIRED":
        return t("دعوت‌نامه منقضی شده است", "Invitation Expired");
      case "REVOKED":
        return t("دعوت‌نامه لغو شده است", "Invitation Revoked");
      case "ALREADY_ACCEPTED":
        return t("این دعوت‌نامه قبلاً مصرف شده است", "Invitation Already Used");
      case "TENANT_INACTIVE":
        return t("فضای کاری یا سایت غیرفعال است", "Workspace or Site Inactive");
      default:
        return t("دعوت‌نامه نامعتبر یا یافت نشد", "Invalid or Unknown Invitation");
    }
  };

  return (
    <AuthShell
      title={t("دعوت به تیم پشتیبانی", "Support Team Invitation")}
      subtitle={t(
        "اعتبار توکن دعوت‌نامه پیش از پذیرش به‌صورت اتمیک در سرور بررسی می‌شود.",
        "Invitation tokens are verified server-side and consumed atomically upon acceptance.",
      )}
    >
      <div className="space-y-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t("در حال استعلام اعتبار توکن از سرور...", "Verifying invitation token...")}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                {isValid ? (
                  <MailOpen className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-[var(--danger-fg)]" />
                )}
                {statusText()}
              </span>
              {preview?.role ? <Badge tone="primary">{preview.role}</Badge> : null}
            </div>

            {isValid ? (
              <div className="space-y-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3.5 text-xs">
                <p>
                  <span className="text-[var(--text-muted)]">
                    {t("فضای کاری: ", "Workspace: ")}
                  </span>
                  <strong className="text-[var(--text-primary)]">{preview.workspaceName}</strong>
                </p>
                <p>
                  <span className="text-[var(--text-muted)]">{t("سایت: ", "Site: ")}</span>
                  <strong className="text-[var(--text-primary)]">{preview.siteName}</strong>
                </p>
                {preview.maskedEmail ? (
                  <p>
                    <span className="text-[var(--text-muted)]">
                      {t("ایمیل دعوت‌شده: ", "Invited Email: ")}
                    </span>
                    <code dir="ltr" className="font-mono text-[var(--text-primary)]">
                      {preview.maskedEmail}
                    </code>
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                {t(
                  "این لینک دعوت معتبر نیست، منقضی شده یا قبلاً استفاده شده است. از مدیر فضای کاری لینک جدید دریافت کنید.",
                  "This invitation link is invalid, expired, revoked, or already consumed. Request a new link from your workspace admin.",
                )}
              </p>
            )}

            {errorMsg ? (
              <div
                role="alert"
                className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-xs text-[var(--danger-fg)]"
              >
                {errorMsg}
              </div>
            ) : null}

            {acceptedSlug ? (
              <div className="flex items-center gap-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3 text-xs text-[var(--success-fg)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {t(
                    "عضویت فعال شد! در حال هدایت به فضای کاری...",
                    "Membership activated! Redirecting to workspace...",
                  )}
                </span>
              </div>
            ) : null}

            <div className="flex flex-col gap-2.5 sm:flex-row">
              {isValid ? (
                <Button
                  variant="primary"
                  className="flex-1"
                  loading={submitting}
                  leftIcon={<ShieldCheck className="h-4 w-4" />}
                  onClick={() => void handleAccept()}
                >
                  {t("پذیرش دعوت و فعال‌سازی عضویت", "Accept Invitation")}
                </Button>
              ) : null}
              <Link
                href={`/login?next=${encodeURIComponent(`/invitations/${token}`)}`}
                className="flex-1"
              >
                <Button variant="secondary" className="w-full">
                  {t("ورود به حساب", "Sign In")}
                </Button>
              </Link>
            </div>
          </>
        )}
      </div>
    </AuthShell>
  );
}
