"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Building2,
  Check,
  Globe,
  KeyRound,
  LogOut,
  Mail,
  Moon,
  Shield,
  ShieldCheck,
  Smartphone,
  Sun,
  User,
} from "lucide-react";
import { PingDeskLogo } from "@/components/brand/PingDeskLogo";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Avatar, Badge, Card } from "@/components/ui/DataDisplay";
import { Input } from "@/components/ui/FormControls";
import type { ServerUserProfile, WorkspaceListItem } from "@/lib/data/server-loaders";
import { localizeApiError } from "@/lib/errors/localize-api-error";
import { getAttachmentsTemporarilyUnavailableMessage } from "@/lib/security/attachment-messages";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export function UserProfilePageClient({
  user,
  workspaces,
}: {
  readonly user: ServerUserProfile;
  readonly workspaces: readonly WorkspaceListItem[];
}) {
  const router = useRouter();
  const { locale, theme, setLocale, setTheme, t, pushToast } = useApp();
  const isFa = locale === "fa";

  const [fullName, setFullName] = useState(user.fullName);
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const primaryWorkspace = workspaces[0] ?? null;
  const attachmentNotice = getAttachmentsTemporarilyUnavailableMessage(locale);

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
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: { code?: string; message?: string };
      };
      if (!res.ok || !json.success) {
        const msg = localizeApiError(json.error, locale, {
          fa: "ذخیره اطلاعات پروفایل ناموفق بود.",
          en: "Failed to save profile details.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }
      setNewPassword("");
      pushToast({
        title: t("پروفایل کاربری با موفقیت به‌روزرسانی شد", "Profile updated successfully"),
        variant: "success",
      });
      router.refresh();
    } catch {
      const msg = t("خطا در ارتباط با سرور هنگام ذخیره پروفایل.", "Network error saving profile.");
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      const res = await fetch("/api/v1/auth/logout?scope=local", { method: "POST" });
      try {
        const supabase = getSupabaseBrowserClient();
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // Server logout already revoked cookies
      }
      if (!res.ok) {
        pushToast({
          title: t("خروج از حساب ناموفق بود", "Failed to sign out"),
          variant: "danger",
        });
        return;
      }
      pushToast({
        title: t("با موفقیت از حساب خارج شدید", "Signed out successfully"),
        variant: "info",
      });
      router.replace("/login");
      router.refresh();
    } catch {
      pushToast({
        title: t("خطا در ارتباط با سرور هنگام خروج", "Network error signing out"),
        variant: "danger",
      });
    } finally {
      setSigningOut(false);
    }
  };

  const formatRole = (role: string) => {
    if (!isFa) return role;
    const map: Record<string, string> = {
      OWNER: "مالک",
      ADMIN: "مدیر",
      SUPERVISOR: "سرپرست",
      AGENT: "پشتیبان",
      VIEWER: "مشاهده‌گر",
    };
    return map[role] ?? role;
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Clean Standalone Top Bar */}
      <header className="sticky inset-bs-0 z-20 border-b border-[var(--border-default)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href={primaryWorkspace ? `/w/${primaryWorkspace.slug}` : "/"}>
              <PingDeskLogo size={30} showWordmark />
            </Link>
            <span className="hidden h-5 w-px bg-[var(--border-default)] sm:block" />
            <span className="hidden text-xs font-semibold text-[var(--text-muted)] sm:block">
              {t("صفحه پروفایل کاربری", "User Profile")}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link href={primaryWorkspace ? `/w/${primaryWorkspace.slug}` : "/demo"}>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />}
              >
                {primaryWorkspace
                  ? t("بازگشت به داشبورد", "Back to Dashboard")
                  : t("بازگشت به دموی زنده", "Back to Demo")}
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              loading={signingOut}
              leftIcon={<LogOut className="h-3.5 w-3.5" />}
              onClick={() => void handleLogout()}
            >
              {t("خروج", "Sign Out")}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        {/* Hero Cover & Identity Card */}
        <Card elevated className="overflow-hidden">
          <div className="relative h-28 bg-gradient-to-l from-[#4F46E5]/35 via-[#6366F1]/20 to-[#06B6D4]/20 sm:h-36">
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-35"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.22) 1px, transparent 0)",
                backgroundSize: "20px 20px",
              }}
            />
          </div>

          <div className="relative flex flex-wrap items-end justify-between gap-4 px-6 pb-6">
            <div className="-mt-12 flex flex-wrap items-end gap-4">
              <div className="rounded-full bg-[var(--bg-surface)] p-1.5 shadow-xl">
                <Avatar
                  name={fullName || user.email || "?"}
                  src={user.avatarUrl ?? null}
                  size="xl"
                  status="online"
                />
              </div>
              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-extrabold sm:text-2xl">
                    {fullName || t("کاربر PingDesk", "PingDesk User")}
                  </h1>
                  <Badge tone="success" dot>
                    {t("حساب تأییدشده", "Verified Account")}
                  </Badge>
                </div>
                <p
                  dir="ltr"
                  className="mt-1 flex items-center gap-1.5 font-mono text-xs text-[var(--text-muted)]"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {user.email}
                </p>
              </div>
            </div>

            {primaryWorkspace ? (
              <Link href={`/w/${primaryWorkspace.slug}`}>
                <Button variant="primary" size="sm">
                  {t("ورود به فضای کاری", "Open Workspace")}
                </Button>
              </Link>
            ) : (
              <Link href="/onboarding">
                <Button variant="primary" size="sm">
                  {t("ساخت فضای کاری", "Create Workspace")}
                </Button>
              </Link>
            )}
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left/Main Form Column */}
          <form onSubmit={handleSave} className="space-y-5 lg:col-span-7">
            <Card elevated className="space-y-5 p-6">
              <div>
                <h2 className="text-sm font-bold">{t("اطلاعات هویتی حساب", "Account Identity")}</h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {t(
                    "اگر تصویر پروفایل نداشته باشید، حرف اول نام (یا در نام‌های دو بخشی حرف اول نام و نام خانوادگی) روی آواتار نمایش داده می‌شود.",
                    "Without a profile photo, your avatar displays your first initial (or first + last initials for multi-word names).",
                  )}
                </p>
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
                  "حداقل ۸ کاراکتر شامل حرف انگلیسی و عدد",
                  "Min 8 characters (letters + numbers)",
                )}
                startAdornment={<KeyRound className="h-4 w-4" />}
              />

              <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[11px] text-[var(--text-muted)]">
                {attachmentNotice}
              </div>

              {errorMsg ? (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs text-[var(--danger-fg)]"
                >
                  {errorMsg}
                </div>
              ) : null}

              <Button type="submit" variant="primary" loading={saving}>
                {t("ذخیره تغییرات پروفایل", "Save Profile Changes")}
              </Button>
            </Card>

            {/* Quick Theme & Language Preferences */}
            <Card elevated className="space-y-4 p-6">
              <h2 className="text-sm font-bold">
                {t("ظاهر و زبان رابط کاربری", "Theme & Language")}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3 text-xs font-semibold transition-colors hover:border-[var(--primary-border)]"
                >
                  <span className="flex items-center gap-2">
                    {theme === "dark" ? (
                      <Moon className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                    ) : (
                      <Sun className="h-4 w-4 text-amber-400" />
                    )}
                    {theme === "dark" ? t("حالت تیره", "Dark Mode") : t("حالت روشن", "Light Mode")}
                  </span>
                  <Check className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
                </button>
                <button
                  type="button"
                  onClick={() => setLocale(isFa ? "en" : "fa")}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3 text-xs font-semibold transition-colors hover:border-[var(--primary-border)]"
                >
                  <span className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                    {isFa ? "فارسی (RTL)" : "English (LTR)"}
                  </span>
                  <Check className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
                </button>
              </div>
            </Card>
          </form>

          {/* Right/Side Column: Workspaces & Security */}
          <div className="space-y-5 lg:col-span-5">
            <Card elevated className="space-y-3 p-6">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <Building2 className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                  {t("فضاهای کاری شما", "Your Workspaces")}
                </h2>
                <Badge tone="neutral">
                  {isFa ? workspaces.length.toLocaleString("fa-IR") : workspaces.length}
                </Badge>
              </div>

              {workspaces.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {t(
                    "هنوز عضو هیچ فضای کاری نیستید. از دکمه بالا اولین فضای کاری خود را بسازید.",
                    "You are not a member of any workspace yet.",
                  )}
                </p>
              ) : (
                <div className="space-y-2">
                  {workspaces.map((ws) => (
                    <Link
                      key={ws.id}
                      href={`/w/${ws.slug}`}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs transition-colors hover:border-[var(--primary-border)]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold">{ws.name}</p>
                        <p dir="ltr" className="font-mono text-[10px] text-[var(--text-muted)]">
                          /{ws.slug}
                        </p>
                      </div>
                      <Badge tone="primary">{formatRole(ws.role)}</Badge>
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            <Card elevated className="space-y-3 p-6">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Shield className="h-4 w-4 text-[var(--success-fg)]" />
                {t("امنیت و تنظیمات پیشرفته", "Security & Preferences")}
              </h2>
              <Link href="/settings/security/mfa" className="block">
                <Button
                  variant="secondary"
                  className="w-full justify-start"
                  leftIcon={<Smartphone className="h-4 w-4" />}
                >
                  {t("تنظیم احراز هویت TOTP MFA", "Configure TOTP MFA")}
                </Button>
              </Link>
              <Link href="/settings/security/sessions" className="block">
                <Button
                  variant="secondary"
                  className="w-full justify-start"
                  leftIcon={<ShieldCheck className="h-4 w-4" />}
                >
                  {t("مدیریت و لغو نشست‌های فعال", "Active Sessions & Revoke")}
                </Button>
              </Link>
              <Link href="/settings/notifications" className="block">
                <Button
                  variant="secondary"
                  className="w-full justify-start"
                  leftIcon={<Bell className="h-4 w-4" />}
                >
                  {t("ترجیحات اعلان‌ها", "Notification Preferences")}
                </Button>
              </Link>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
