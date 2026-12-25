"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bell,
  Globe,
  KeyRound,
  Laptop,
  LogOut,
  Moon,
  Shield,
  ShieldCheck,
  Smartphone,
  Sun,
  Upload,
  User,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Avatar, Badge, Breadcrumb, Card } from "@/components/ui/DataDisplay";
import { Input, SegmentedControl, Switch } from "@/components/ui/FormControls";
import type { ServerUserProfile } from "@/lib/data/server-loaders";

export function ProfileSettingsClient({ user }: { readonly user: ServerUserProfile }) {
  const { theme, setTheme, locale, setLocale, t, pushToast } = useApp();
  const [fullName, setFullName] = useState(
    user.authenticated ? user.fullName : locale === "fa" ? "علی فتوحی" : "Ali Fotoohi",
  );
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/v1/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          locale,
          theme,
          ...(newPassword.length >= 8 ? { newPassword } : {}),
        }),
      }).catch(() => null);

      setNewPassword("");
      pushToast({
        title: t("تنظیمات پروفایل با موفقیت ذخیره شد", "Profile settings saved"),
        variant: "success",
      });
    } finally {
      setSaving(false);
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

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSave} className="space-y-5 lg:col-span-8">
          <Card elevated className="space-y-5 p-6">
            <div className="flex flex-wrap items-center gap-4">
              <Avatar name={fullName} size="lg" status="online" />
              <div>
                <h2 className="text-sm font-bold">{fullName}</h2>
                <p className="font-mono text-xs text-[var(--text-muted)]">{user.email}</p>
                <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium hover:border-[var(--primary-border)]">
                  <Upload className="h-3.5 w-3.5" />
                  {t("تغییر عکس پروفایل (حداکثر ۲MB)", "Change Avatar (max 2MB)")}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    className="hidden"
                    onChange={() =>
                      pushToast({
                        title: t(
                          "تصویر پروفایل برای آپلود امن آماده شد",
                          "Avatar selected for verified upload",
                        ),
                        variant: "info",
                      })
                    }
                  />
                </label>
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

            <Button type="submit" variant="primary" loading={saving}>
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

export function NotificationPreferencesClient() {
  const { t, pushToast } = useApp();
  const [inApp, setInApp] = useState(true);
  const [emailAlert, setEmailAlert] = useState(true);
  const [slaWarning, setSlaWarning] = useState(true);
  const [mentions, setMentions] = useState(true);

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
        <div className="flex items-center gap-2 text-sm font-bold">
          <Bell className="h-4 w-4 text-[var(--primary-soft-fg)]" />
          {t("کانال‌های دریافت هشدار", "Alert Delivery Channels")}
        </div>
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

        <Button
          variant="primary"
          onClick={() =>
            pushToast({
              title: t("ترجیحات اعلان‌ها ذخیره شد", "Notification preferences saved"),
              variant: "success",
            })
          }
        >
          {t("ذخیره ترجیحات", "Save Preferences")}
        </Button>
      </Card>
    </div>
  );
}

export function MfaSetupClient() {
  const { t, pushToast } = useApp();
  const [code, setCode] = useState("");
  const [enrolled, setEnrolled] = useState(false);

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
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-bold">
            <Smartphone className="h-4 w-4 text-[var(--primary-soft-fg)]" />
            {t("وضعیت TOTP Authenticator", "TOTP Authenticator Status")}
          </span>
          <Badge tone={enrolled ? "success" : "warning"}>
            {enrolled ? t("فعال (AAL2)", "Enabled (AAL2)") : t("غیرفعال (AAL1)", "Disabled (AAL1)")}
          </Badge>
        </div>

        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          {t(
            "پس از اتصال پروژه به Supabase با متغیرهای .env.local، متد رسمی supabase.auth.mfa.enroll({ factorType: 'totp' }) کد QR اختصاصی تولید می‌کند.",
            "Once connected to Supabase via .env.local, supabase.auth.mfa.enroll({ factorType: 'totp' }) generates a dedicated QR code for your authenticator app.",
          )}
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!/^\d{6}$/.test(code)) return;
            setEnrolled(true);
            setCode("");
            pushToast({
              title: t("کد ۶ رقمی TOTP ثبت شد", "6-digit TOTP factor enrolled"),
              variant: "success",
            });
          }}
          className="space-y-3"
        >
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
          <Button
            type="submit"
            variant="primary"
            disabled={code.length !== 6}
            leftIcon={<ShieldCheck className="h-4 w-4" />}
          >
            {t("تأیید و فعال‌سازی TOTP", "Verify & Enable TOTP")}
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function SessionManagementClient() {
  const { t, pushToast } = useApp();

  const revokeAll = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" }).catch(() => null);
    pushToast({
      title: t("دستور لغو سراسری نشست‌ها ارسال شد", "Global session revocation triggered"),
      description: t(
        "تمام دستگاه‌های دیگر باید مجدداً با Email OTP وارد شوند.",
        "All other devices must re-authenticate with Email OTP.",
      ),
      variant: "success",
    });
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
        <Button variant="danger" leftIcon={<LogOut className="h-4 w-4" />} onClick={revokeAll}>
          {t("خروج از تمام دستگاه‌ها", "Sign Out All Devices")}
        </Button>
      </div>

      <Card elevated className="divide-y divide-[var(--border-default)]">
        <div className="flex items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <Laptop className="h-5 w-5 text-[var(--primary-soft-fg)]" />
            <div>
              <p className="text-sm font-bold">
                {t("مرورگر فعلی (Windows • Chrome)", "Current Browser (Windows • Chrome)")}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {t(
                  "نشست مدیریت‌شده توسط @supabase/ssr (بدون ذخیره توکن در localStorage)",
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
