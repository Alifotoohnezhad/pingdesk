"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Globe,
  KeyRound,
  Laptop,
  Loader2,
  LogOut,
  Moon,
  QrCode,
  RefreshCw,
  Shield,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Avatar, Badge, Breadcrumb, Card } from "@/components/ui/DataDisplay";
import { Input, SegmentedControl, Switch } from "@/components/ui/FormControls";
import type { ServerUserProfile } from "@/lib/data/server-loaders";
import { localizeApiError } from "@/lib/errors/localize-api-error";
import { getAttachmentsTemporarilyUnavailableMessage } from "@/lib/security/attachment-messages";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface ApiEnvelope<T> {
  readonly success?: boolean;
  readonly data?: T;
  readonly error?: { readonly code?: string; readonly message?: string };
}

export function ProfileSettingsClient({ user }: { readonly user: ServerUserProfile }) {
  const { theme, setTheme, locale, setLocale, t, pushToast } = useApp();
  const attachmentDisabledNotice = getAttachmentsTemporarilyUnavailableMessage(locale);
  const [fullName, setFullName] = useState(user.fullName);
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/v1/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          locale,
          theme,
          ...(newPassword.length > 0 ? { newPassword } : {}),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<{ updated?: boolean }>;
      if (!res.ok || !json.success) {
        const msg = localizeApiError(json.error, locale, {
          fa: "ذخیره تنظیمات پروفایل ناموفق بود.",
          en: "Failed to save profile settings.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }

      setNewPassword("");
      pushToast({
        title: t("تنظیمات پروفایل با موفقیت ذخیره شد", "Profile settings saved"),
        variant: "success",
      });
    } catch {
      const msg = t("خطا در ارتباط با سرور هنگام ذخیره پروفایل.", "Network error saving profile.");
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (file: File | null) => {
    if (!file) return;
    setErrorMsg(null);
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/v1/settings/profile/avatar", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<{
        avatarPath?: string;
        previewUrl?: string | null;
      }>;
      if (!res.ok || !json.success) {
        const msg = localizeApiError(json.error, locale, {
          fa: "آپلود تصویر پروفایل ناموفق بود.",
          en: "Avatar upload failed.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }
      pushToast({
        title: t("تصویر پروفایل با موفقیت ذخیره شد", "Avatar uploaded and saved"),
        variant: "success",
      });
    } catch {
      const msg = t("خطا در آپلود تصویر پروفایل.", "Network error uploading avatar.");
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
    } finally {
      setUploadingAvatar(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: t("تنظیمات حساب", "Account Settings") },
            { label: t("پروفایل کاربری", "Profile") },
          ]}
        />
        <h1 className="mt-2 text-2xl font-extrabold">
          {t("پروفایل کاربری، ظاهر و زبان", "Profile, Appearance & Language")}
        </h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {t(
            "مدیریت اطلاعات حساب، تصویر پروفایل، تغییر رمز عبور، تم تیره/روشن و زبان رابط کاربری.",
            "Manage your account details, avatar, password, dark/light theme, and interface language.",
          )}
        </p>
      </div>

      {!user.authenticated ? (
        <Card elevated className="p-5">
          <p className="text-xs text-[var(--warning-fg)]">
            {t(
              "برای مشاهده و ویرایش پروفایل، ابتدا وارد حساب کاربری خود شوید.",
              "Please sign in to view and update your profile.",
            )}
          </p>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSave} className="space-y-5 lg:col-span-8">
          <Card elevated className="space-y-5 p-6">
            <div className="flex flex-wrap items-center gap-4">
              <Avatar name={fullName || user.email || "?"} size="lg" status="online" />
              <div>
                <h2 className="text-sm font-bold">{fullName || t("بدون نام", "Unnamed User")}</h2>
                <p className="font-mono text-xs text-[var(--text-muted)]">{user.email}</p>
                <label
                  title={attachmentDisabledNotice}
                  className="mt-2 inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium opacity-60"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  {t("تغییر عکس پروفایل (موقتاً غیرفعال)", "Change Avatar (Temporarily Disabled)")}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    disabled
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      void handleAvatarUpload(f);
                      e.target.value = "";
                    }}
                  />
                </label>
                <p className="mt-1.5 max-w-md text-[11px] text-[var(--warning-fg)]">
                  {attachmentDisabledNotice}
                </p>
              </div>
            </div>

            <Input
              label={t("نام و نام خانوادگی", "Full Name")}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              startAdornment={<User className="h-4 w-4" />}
            />

            <Input
              label={t("تغییر رمز عبور (اختیاری)", "New Password (Optional)")}
              type="password"
              dir="ltr"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t(
                "حداقل ۸ کاراکتر (حرف انگلیسی + عدد)",
                "Min 8 characters (letters + numbers)",
              )}
              startAdornment={<KeyRound className="h-4 w-4" />}
            />

            <div className="grid gap-4 border-t border-[var(--border-default)] pt-4 sm:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  {t("تم رابط کاربری", "Interface Theme")}
                </p>
                <SegmentedControl
                  value={theme}
                  onChange={setTheme}
                  options={[
                    {
                      value: "dark",
                      label: t("تیره (Dark)", "Dark"),
                      icon: <Moon className="h-3.5 w-3.5" />,
                    },
                    {
                      value: "light",
                      label: t("روشن (Light)", "Light"),
                      icon: <Sun className="h-3.5 w-3.5" />,
                    },
                  ]}
                />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  {t("زبان و جهت صفحه", "Language & Direction")}
                </p>
                <SegmentedControl
                  value={locale}
                  onChange={setLocale}
                  options={[
                    {
                      value: "fa",
                      label: "فارسی (RTL)",
                      icon: <Globe className="h-3.5 w-3.5" />,
                    },
                    {
                      value: "en",
                      label: "English (LTR)",
                      icon: <Globe className="h-3.5 w-3.5" />,
                    },
                  ]}
                />
              </div>
            </div>

            {errorMsg ? (
              <div
                role="alert"
                className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs text-[var(--danger-fg)]"
              >
                {errorMsg}
              </div>
            ) : null}

            <Button type="submit" variant="primary" loading={saving} disabled={!user.authenticated}>
              {t("ذخیره تغییرات پروفایل", "Save Profile Changes")}
            </Button>
          </Card>
        </form>

        <Card elevated className="space-y-3 p-5 lg:col-span-4">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Shield className="h-4 w-4 text-[var(--success-fg)]" />
            {t("امنیت پیشرفته حساب", "Advanced Account Security")}
          </h2>
          <Link href="/settings/security/mfa" className="block">
            <Button variant="secondary" className="w-full justify-start">
              {t("تنظیم TOTP MFA (اپلیکیشن Authenticator)", "Configure TOTP MFA Authenticator")}
            </Button>
          </Link>
          <Link href="/settings/security/sessions" className="block">
            <Button variant="secondary" className="w-full justify-start">
              {t("مدیریت و لغو نشست‌های فعال", "Manage & Revoke Active Sessions")}
            </Button>
          </Link>
          <Link href="/settings/notifications" className="block">
            <Button variant="secondary" className="w-full justify-start">
              {t("ترجیحات اعلان‌ها", "Notification Preferences")}
            </Button>
          </Link>
        </Card>
      </div>
    </div>
  );
}

interface NotificationPrefsPayload {
  readonly inAppEnabled: boolean;
  readonly emailEnabled: boolean;
  readonly browserPushEnabled: boolean;
  readonly mutedEventTypes: readonly string[];
}

export function NotificationPreferencesClient() {
  const { locale, t, pushToast } = useApp();
  const [inApp, setInApp] = useState(true);
  const [emailAlert, setEmailAlert] = useState(true);
  const [slaWarning, setSlaWarning] = useState(true);
  const [mentions, setMentions] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadPrefs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/settings/notifications", { cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<NotificationPrefsPayload>;
      if (!res.ok || !json.success || !json.data) {
        setErrorMsg(
          localizeApiError(json.error, locale, {
            fa: "بارگذاری ترجیحات اعلان‌ها ناموفق بود.",
            en: "Failed to load notification preferences.",
          }),
        );
        return;
      }
      setInApp(json.data.inAppEnabled);
      setEmailAlert(json.data.emailEnabled);
      const muted = new Set(json.data.mutedEventTypes);
      setSlaWarning(!muted.has("SLA_WARNING"));
      setMentions(!muted.has("INTERNAL_MENTION"));
    } catch {
      setErrorMsg(t("خطا در ارتباط با سرور.", "Network error loading preferences."));
    } finally {
      setLoading(false);
    }
  }, [locale, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadPrefs();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadPrefs]);

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg(null);
    const mutedEventTypes: string[] = [];
    if (!slaWarning) mutedEventTypes.push("SLA_WARNING");
    if (!mentions) mutedEventTypes.push("INTERNAL_MENTION");
    try {
      const res = await fetch("/api/v1/settings/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inAppEnabled: inApp,
          emailEnabled: emailAlert,
          browserPushEnabled: false,
          mutedEventTypes,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<NotificationPrefsPayload>;
      if (!res.ok || !json.success) {
        const msg = localizeApiError(json.error, locale, {
          fa: "ذخیره ترجیحات اعلان‌ها ناموفق بود.",
          en: "Failed to save notification preferences.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }
      pushToast({
        title: t("ترجیحات اعلان‌ها در سرور ذخیره شد", "Notification preferences saved"),
        variant: "success",
      });
    } catch {
      const msg = t("خطا در ارتباط با سرور.", "Network error saving preferences.");
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: t("تنظیمات", "Settings"), href: "/settings/profile" },
            { label: t("ترجیحات اعلان‌ها", "Notifications") },
          ]}
        />
        <h1 className="mt-2 text-2xl font-extrabold">
          {t("تنظیمات اعلان‌ها", "Notification Preferences")}
        </h1>
      </div>

      <Card elevated className="max-w-2xl space-y-5 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Bell className="h-4 w-4 text-[var(--primary-soft-fg)]" />
            {t("کانال‌های دریافت هشدار", "Alert Delivery Channels")}
          </div>
          {errorMsg ? (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadPrefs()}
            >
              {t("تلاش مجدد", "Retry")}
            </Button>
          ) : null}
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-4 text-xs text-[var(--text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t("در حال دریافت تنظیمات از سرور...", "Loading notification preferences...")}
          </div>
        ) : (
          <>
            <Switch
              label={t("اعلان داخل برنامه (In-App)", "In-App Notifications")}
              description={t(
                "نمایش پیام‌های جدید و تخصیص گفتگو در مرکز اعلان‌ها",
                "Show new messages and conversation assignments in Notification Center",
              )}
              checked={inApp}
              onChange={setInApp}
            />
            <Switch
              label={t("اعلان ایمیلی (Resend)", "Email Alerts (Resend)")}
              description={t(
                "ارسال ایمیل زمانی که آنلاین نیستید و گفتگوی جدیدی اختصاص می‌یابد",
                "Send transactional email alerts when offline and assigned a conversation",
              )}
              checked={emailAlert}
              onChange={setEmailAlert}
            />
            <Switch
              label={t("هشدار نزدیک شدن به نقض SLA", "SLA Breach Warning")}
              description={t(
                "اعلان فوری هنگام باقی‌ماندن کمتر از ۱۰ دقیقه به موعد SLA",
                "Alert immediately when less than 10 minutes remain before an SLA target",
              )}
              checked={slaWarning}
              onChange={setSlaWarning}
            />
            <Switch
              label={t("منشن در یادداشت‌های داخلی (@mention)", "Internal Note Mentions (@mention)")}
              description={t(
                "اطلاع‌رسانی زمانی که همکاری شما را در یادداشت داخلی نام می‌برد",
                "Notify when a teammate mentions you inside a private internal note",
              )}
              checked={mentions}
              onChange={setMentions}
            />

            {errorMsg ? (
              <div
                role="alert"
                className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs text-[var(--danger-fg)]"
              >
                {errorMsg}
              </div>
            ) : null}

            <Button variant="primary" loading={saving} onClick={() => void handleSave()}>
              {t("ذخیره ترجیحات", "Save Preferences")}
            </Button>
          </>
        )}
      </Card>
    </div>
  );
}

interface VerifiedTotpFactor {
  readonly id: string;
  readonly friendlyName: string;
  readonly status: string;
}

interface PendingEnrollment {
  readonly factorId: string;
  readonly qrCode: string;
  readonly secret: string;
}

/**
 * Real Supabase Auth TOTP MFA enrollment, verification, AAL inspection, and unenrollment.
 * NEVER marks MFA enabled without a real verified Supabase Auth factor & challengeAndVerify().
 */
export function MfaSetupClient() {
  const { locale, t, pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aal, setAal] = useState<{ currentLevel: string | null; nextLevel: string | null }>({
    currentLevel: null,
    nextLevel: null,
  });
  const [verifiedFactors, setVerifiedFactors] = useState<readonly VerifiedTotpFactor[]>([]);
  const [pendingEnroll, setPendingEnroll] = useState<PendingEnrollment | null>(null);
  const [code, setCode] = useState("");

  const refreshMfaState = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const [factorsRes, aalRes] = await Promise.all([
        supabase.auth.mfa.listFactors(),
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      ]);

      if (factorsRes.error) {
        setErrorMsg(
          localizeApiError({ message: factorsRes.error.message }, locale, {
            fa: "استعلام وضعیت MFA ناموفق بود.",
            en: "Failed to load MFA status.",
          }),
        );
        setVerifiedFactors([]);
        return;
      }

      const totpList = (factorsRes.data?.totp ?? [])
        .filter((f: { status?: string }) => f.status === "verified")
        .map((f: { id: string; friendly_name?: string | null; status: string }) => ({
          id: f.id,
          friendlyName: f.friendly_name ?? "Authenticator",
          status: f.status,
        }));
      setVerifiedFactors(totpList);

      if (!aalRes.error && aalRes.data) {
        setAal({
          currentLevel: aalRes.data.currentLevel,
          nextLevel: aalRes.data.nextLevel,
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t(
              "اتصال به Supabase Auth برای مدیریت MFA برقرار نیست.",
              "Unable to reach Supabase Auth MFA service.",
            ),
      );
      setVerifiedFactors([]);
    } finally {
      setLoading(false);
    }
  }, [locale, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshMfaState();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshMfaState]);

  const handleStartEnroll = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "PingDesk Authenticator",
      });
      if (error || !data?.id || !data.totp?.qr_code || !data.totp?.secret) {
        setErrorMsg(
          localizeApiError({ message: error?.message }, locale, {
            fa: "شروع ثبت TOTP در سرور ناموفق بود.",
            en: "Failed to start TOTP enrollment.",
          }),
        );
        return;
      }
      setPendingEnroll({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
      setCode("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t("خطا در شروع ثبت TOTP.", "Error starting TOTP enrollment."),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEnroll || !/^\d{6}$/.test(code)) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: pendingEnroll.factorId,
        code,
      });
      if (error) {
        const msg = localizeApiError({ message: error.message }, locale, {
          fa: "کد ۶ رقمی نامعتبر است.",
          en: "Invalid 6-digit TOTP code.",
        });
        setErrorMsg(msg);
        pushToast({
          title: t("کد ۶ رقمی توسط Supabase Auth رد شد", "6-digit TOTP code rejected"),
          description: msg,
          variant: "danger",
        });
        return;
      }
      setPendingEnroll(null);
      setCode("");
      await refreshMfaState();
      pushToast({
        title: t("احراز هویت TOTP با موفقیت فعال شد (AAL2)", "TOTP MFA verified and enabled"),
        variant: "success",
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t("خطا در تأیید کد TOTP.", "Failed to verify TOTP code."),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUnenroll = async (factorId: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) {
        const msg = localizeApiError({ message: error.message }, locale, {
          fa: "حذف عامل TOTP ناموفق بود.",
          en: "Failed to remove TOTP factor.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }
      await refreshMfaState();
      pushToast({
        title: t("عامل TOTP با موفقیت حذف شد", "TOTP factor removed"),
        variant: "info",
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t("خطا در حذف عامل TOTP.", "Failed to remove TOTP factor."),
      );
    } finally {
      setBusy(false);
    }
  };

  const isVerifiedEnrolled = verifiedFactors.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: t("تنظیمات", "Settings"), href: "/settings/profile" },
            { label: t("احراز هویت TOTP MFA", "TOTP MFA") },
          ]}
        />
        <h1 className="mt-2 text-2xl font-extrabold">
          {t(
            "احراز هویت دو مرحله‌ای با Authenticator (TOTP)",
            "Two-Factor Authenticator (TOTP MFA)",
          )}
        </h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {t(
            "علاوه بر کد Email OTP اجباری هنگام ورود، می‌توانید MFA رسمی Supabase Auth (ارتقا از AAL1 به AAL2) را با Google Authenticator یا Authy فعال کنید.",
            "In addition to mandatory login Email OTP, enroll native Supabase Auth TOTP MFA (AAL1 to AAL2) using Google Authenticator or Authy.",
          )}
        </p>
      </div>

      <Card elevated className="max-w-xl space-y-5 p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-bold">
            <Smartphone className="h-4 w-4 text-[var(--primary-soft-fg)]" />
            {t("وضعیت واقعی Supabase Auth MFA", "Verified Supabase Auth MFA Status")}
          </span>
          <div className="flex items-center gap-2">
            {aal.currentLevel ? (
              <Badge tone={aal.currentLevel === "aal2" ? "success" : "neutral"}>
                {aal.currentLevel.toUpperCase()}
              </Badge>
            ) : null}
            <Badge tone={isVerifiedEnrolled ? "success" : "warning"}>
              {isVerifiedEnrolled ? t("فعال و تأییدشده", "Verified") : t("غیرفعال", "Not Enrolled")}
            </Badge>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-4 text-xs text-[var(--text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t(
              "در حال استعلام وضعیت MFA از Supabase Auth...",
              "Checking Supabase Auth MFA state...",
            )}
          </div>
        ) : null}

        {errorMsg ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs text-[var(--danger-fg)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {!loading && verifiedFactors.length > 0 ? (
          <div className="space-y-2">
            {verifiedFactors.map((factor) => (
              <div
                key={factor.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3"
              >
                <div>
                  <p className="text-xs font-bold text-[var(--text-primary)]">
                    {factor.friendlyName}
                  </p>
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">{factor.id}</p>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  loading={busy}
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={() => void handleUnenroll(factor.id)}
                >
                  {t("حذف TOTP", "Unenroll")}
                </Button>
              </div>
            ))}
          </div>
        ) : null}

        {!loading && !isVerifiedEnrolled && !pendingEnroll ? (
          <Button
            variant="primary"
            loading={busy}
            leftIcon={<QrCode className="h-4 w-4" />}
            onClick={() => void handleStartEnroll()}
          >
            {t("شروع راه‌اندازی Authenticator و تولید QR", "Start TOTP Enrollment & Generate QR")}
          </Button>
        ) : null}

        {pendingEnroll ? (
          <form onSubmit={(e) => void handleVerifyEnroll(e)} className="space-y-4">
            <div className="flex flex-col items-center gap-3 rounded-xl border border-[var(--border-default)] bg-white p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pendingEnroll.qrCode}
                alt={t("کد QR اپلیکیشن Authenticator", "Authenticator QR Code")}
                className="h-44 w-44"
              />
            </div>
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs">
              <p className="mb-1 font-medium text-[var(--text-secondary)]">
                {t("کلید دستی (Secret Key):", "Manual Setup Secret:")}
              </p>
              <code dir="ltr" className="block break-all font-mono text-[var(--text-primary)]">
                {pendingEnroll.secret}
              </code>
            </div>
            <Input
              label={t("کد ۶ رقمی اپلیکیشن Authenticator", "6-Digit Authenticator Code")}
              dir="ltr"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              className="font-mono tracking-widest"
              startAdornment={<KeyRound className="h-4 w-4" />}
            />
            <div className="flex items-center gap-2">
              <Button
                type="submit"
                variant="primary"
                loading={busy}
                disabled={code.length !== 6}
                leftIcon={<ShieldCheck className="h-4 w-4" />}
              >
                {t("تأیید و فعال‌سازی TOTP", "Verify & Enable TOTP")}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  void handleUnenroll(pendingEnroll.factorId);
                  setPendingEnroll(null);
                }}
              >
                {t("انصراف", "Cancel")}
              </Button>
            </div>
          </form>
        ) : null}
      </Card>
    </div>
  );
}

export function SessionManagementClient() {
  const router = useRouter();
  const { locale, t, pushToast } = useApp();
  const [busyScope, setBusyScope] = useState<"local" | "global" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const performLogout = async (scope: "local" | "global") => {
    setBusyScope(scope);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/auth/logout?scope=${scope}`, { method: "POST" });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<{
        signedOut?: boolean;
        scope?: string;
      }>;
      if (!res.ok || !json.success) {
        const msg = localizeApiError(json.error, locale, {
          fa: "لغو نشست ناموفق بود. لطفاً دوباره تلاش کنید.",
          en: "Failed to revoke session.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }

      pushToast({
        title:
          scope === "global"
            ? t(
                "تمام نشست‌های فعال در همه دستگاه‌ها لغو شد",
                "All active sessions revoked globally",
              )
            : t("از این دستگاه خارج شدید", "Signed out of this device"),
        ...(scope === "global"
          ? {
              description: t(
                "تمام دستگاه‌های دیگر باید مجدداً با Email OTP وارد شوند.",
                "All other devices must re-authenticate with Email OTP.",
              ),
            }
          : {}),
        variant: "success",
      });
      router.replace("/login");
    } catch {
      const msg = t("خطا در برقراری ارتباط با سرور هنگام خروج.", "Network error during sign out.");
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
    } finally {
      setBusyScope(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: t("تنظیمات", "Settings"), href: "/settings/profile" },
              { label: t("مدیریت نشست‌ها", "Sessions") },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">
            {t("نشست‌های فعال و کنترل دسترسی", "Active Sessions & Access Control")}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            loading={busyScope === "local"}
            disabled={busyScope !== null}
            leftIcon={<LogOut className="h-4 w-4" />}
            onClick={() => void performLogout("local")}
          >
            {t("خروج از همین دستگاه", "Sign Out This Device")}
          </Button>
          <Button
            variant="danger"
            loading={busyScope === "global"}
            disabled={busyScope !== null}
            leftIcon={<LogOut className="h-4 w-4" />}
            onClick={() => void performLogout("global")}
          >
            {t("خروج از تمام دستگاه‌ها", "Sign Out All Devices")}
          </Button>
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-fg)]"
        >
          {errorMsg}
        </div>
      ) : null}

      <Card elevated className="divide-y divide-[var(--border-default)]">
        <div className="flex items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <Laptop className="h-5 w-5 text-[var(--primary-soft-fg)]" />
            <div>
              <p className="text-sm font-bold">
                {t("نشست فعلی مرورگر", "Current Browser Session")}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {t(
                  "نشست مدیریت‌شده توسط @supabase/ssr با کوکی امن (بدون ذخیره توکن در localStorage)",
                  "Cookie session managed by @supabase/ssr (zero tokens in localStorage)",
                )}
              </p>
            </div>
          </div>
          <Badge tone="success" dot>
            <ShieldCheck className="h-3 w-3" />
            {t("نشست فعلی", "Current Session")}
          </Badge>
        </div>
      </Card>
    </div>
  );
}
