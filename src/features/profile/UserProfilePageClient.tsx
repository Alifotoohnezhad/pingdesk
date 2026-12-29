"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Moon,
  Phone,
  Shield,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sun,
  User,
} from "lucide-react";
import { PingDeskLogo } from "@/components/brand/PingDeskLogo";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Avatar, Badge, Card, Progress } from "@/components/ui/DataDisplay";
import { Input, Textarea } from "@/components/ui/FormControls";
import type { ServerUserProfile, WorkspaceListItem } from "@/lib/data/server-loaders";
import { localizeApiError } from "@/lib/errors/localize-api-error";
import { getAttachmentsTemporarilyUnavailableMessage } from "@/lib/security/attachment-messages";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type ProfileTab = "identity" | "schedule" | "security" | "workspaces";

const WORKDAY_OPTIONS = [
  { key: "sat", fa: "شنبه", en: "Sat" },
  { key: "sun", fa: "یکشنبه", en: "Sun" },
  { key: "mon", fa: "دوشنبه", en: "Mon" },
  { key: "tue", fa: "سه‌شنبه", en: "Tue" },
  { key: "wed", fa: "چهارشنبه", en: "Wed" },
  { key: "thu", fa: "پنج‌شنبه", en: "Thu" },
  { key: "fri", fa: "جمعه", en: "Fri" },
] as const;

const TIMEZONE_OPTIONS = [
  { value: "Asia/Tehran", label: "Asia/Tehran (UTC+03:30)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (UTC+04:00)" },
  { value: "Europe/London", label: "Europe/London (UTC+00:00)" },
  { value: "Europe/Berlin", label: "Europe/Berlin (UTC+01:00)" },
  { value: "America/New_York", label: "America/New_York (UTC-05:00)" },
] as const;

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

  const [activeTab, setActiveTab] = useState<ProfileTab>("identity");
  const [fullName, setFullName] = useState(user.fullName);
  const [jobTitle, setJobTitle] = useState(user.jobTitle ?? "");
  const [phoneExt, setPhoneExt] = useState(user.phoneExt ?? "");
  const [chatSignature, setChatSignature] = useState(user.chatSignature ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [timezone, setTimezone] = useState(user.timezone ?? "Asia/Tehran");
  const [shiftStart, setShiftStart] = useState(user.shiftStart ?? "09:00");
  const [shiftEnd, setShiftEnd] = useState(user.shiftEnd ?? "18:00");
  const [workdays, setWorkdays] = useState<readonly string[]>(
    user.workdays ?? ["sat", "sun", "mon", "tue", "wed"],
  );
  const [maxConcurrentChats, setMaxConcurrentChats] = useState(user.maxConcurrentChats ?? 6);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mfaVerified, setMfaVerified] = useState<boolean>(false);

  const primaryWorkspace = workspaces[0] ?? null;
  const attachmentNotice = getAttachmentsTemporarilyUnavailableMessage(locale);
  const fmtNum = (n: number) => (isFa ? n.toLocaleString("fa-IR") : n.toLocaleString("en-US"));

  useEffect(() => {
    let cancelled = false;
    const checkMfa = async () => {
      try {
        const supabase = getSupabaseBrowserClient();
        const res = await supabase.auth.mfa.listFactors();
        if (cancelled || res.error) return;
        const verified = (res.data?.totp ?? []).some(
          (f: { status?: string }) => f.status === "verified",
        );
        setMfaVerified(verified);
      } catch {
        // Non-blocking status check
      }
    };
    void checkMfa();
    return () => {
      cancelled = true;
    };
  }, []);

  const completionChecks = [
    {
      id: "identity" as const,
      done: fullName.trim().length >= 2,
      label: t("نام کامل", "Full Name"),
    },
    {
      id: "identity" as const,
      done: Boolean(user.email),
      label: t("ایمیل تأییدشده", "Email Verified"),
    },
    {
      id: "identity" as const,
      done: jobTitle.trim().length >= 2,
      label: t("سمت شغلی", "Job Title"),
    },
    {
      id: "identity" as const,
      done: chatSignature.trim().length >= 3,
      label: t("امضای گفتگو", "Signature"),
    },
    { id: "schedule" as const, done: workdays.length > 0, label: t("شیفت کاری", "Work Shift") },
    { id: "security" as const, done: mfaVerified, label: t("TOTP MFA", "TOTP MFA") },
  ];
  const completionPct = Math.round(
    (completionChecks.filter((c) => c.done).length / completionChecks.length) * 100,
  );

  const hasMinLen = newPassword.length >= 8;
  const hasLetter = /[A-Za-z]/.test(newPassword);
  const hasNumber = /\d/.test(newPassword);
  const hasSymbolOrUpper = /[A-Z]/.test(newPassword) || /[^A-Za-z0-9]/.test(newPassword);
  const pwdScore = [hasMinLen, hasLetter, hasNumber, hasSymbolOrUpper].filter(Boolean).length;

  const toggleWorkday = (dayKey: string) => {
    setWorkdays((prev) =>
      prev.includes(dayKey) ? prev.filter((d) => d !== dayKey) : [...prev, dayKey],
    );
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(user.email);
      setCopiedEmail(true);
      pushToast({ title: t("آدرس ایمیل کپی شد", "Email copied"), variant: "info" });
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // ignore
    }
  };

  const patchProfile = async (
    payload: Record<string, unknown>,
    successFa: string,
    successEn: string,
  ) => {
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/v1/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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
        return false;
      }
      pushToast({ title: t(successFa, successEn), variant: "success" });
      router.refresh();
      return true;
    } catch {
      const msg = t("خطا در ارتباط با سرور هنگام ذخیره پروفایل.", "Network error saving profile.");
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      const msg = t(
        "لطفاً نام و نام خانوادگی معتبر (حداقل ۲ کاراکتر) وارد کنید.",
        "Please enter a valid full name (at least 2 characters).",
      );
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
      return;
    }
    await patchProfile(
      {
        fullName: fullName.trim(),
        jobTitle: jobTitle.trim(),
        phoneExt: phoneExt.trim(),
        chatSignature: chatSignature.trim(),
        bio: bio.trim(),
      },
      "مشخصات فردی پروفایل با موفقیت ذخیره شد",
      "Personal profile details saved",
    );
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    await patchProfile(
      {
        timezone,
        shiftStart,
        shiftEnd,
        workdays: [...workdays],
        maxConcurrentChats,
        locale,
        theme,
      },
      "برنامه شیفت و ترجیحات کاری ذخیره شد",
      "Work shift and preferences saved",
    );
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasMinLen || !hasLetter || !hasNumber) {
      const msg = t(
        "رمز عبور جدید باید حداقل ۸ کاراکتر و شامل حروف انگلیسی و عدد باشد.",
        "Password must be at least 8 characters with letters and numbers.",
      );
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
      return;
    }
    if (newPassword !== confirmPassword) {
      const msg = t("تکرار رمز عبور جدید یکسان نیست.", "New password confirmation does not match.");
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
      return;
    }
    const ok = await patchProfile(
      { newPassword },
      "رمز عبور با موفقیت به‌روزرسانی شد",
      "Password updated successfully",
    );
    if (ok) {
      setNewPassword("");
      setConfirmPassword("");
    }
  };

  const handlePersistPreference = async (nextLocale: "fa" | "en", nextTheme: "dark" | "light") => {
    setLocale(nextLocale);
    setTheme(nextTheme);
    try {
      await fetch("/api/v1/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: nextLocale, theme: nextTheme }),
      });
    } catch {
      // Local UI preference already updated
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
      {/* Standalone Top Header */}
      <header className="sticky inset-bs-0 z-20 border-b border-[var(--border-default)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href={primaryWorkspace ? `/w/${primaryWorkspace.slug}` : "/"}>
              <PingDeskLogo size={30} showWordmark />
            </Link>
            <span className="hidden h-5 w-px bg-[var(--border-default)] sm:block" />
            <span className="hidden text-xs font-semibold text-[var(--text-muted)] sm:block">
              {t("پروفایل و مدیریت حساب کاربری", "User Profile & Account")}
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

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        {/* Executive Hero Cover + Identity + Completion Meter */}
        <Card elevated className="overflow-hidden">
          <div className="relative h-32 bg-gradient-to-l from-[#4F46E5]/45 via-[#6366F1]/25 to-[#06B6D4]/20 sm:h-40">
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-35"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.25) 1px, transparent 0)",
                backgroundSize: "20px 20px",
              }}
            />
          </div>

          <div className="relative flex flex-wrap items-end justify-between gap-5 px-6 pb-6">
            <div className="-mt-14 flex flex-wrap items-end gap-4">
              <div className="rounded-full bg-[var(--bg-surface)] p-1.5 shadow-2xl">
                <Avatar
                  name={fullName || user.email || "?"}
                  src={user.avatarUrl ?? null}
                  size="xl"
                  status="online"
                />
              </div>
              <div className="space-y-1.5 pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-extrabold sm:text-2xl">
                    {fullName || t("کاربر PingDesk", "PingDesk User")}
                  </h1>
                  <Badge tone="success" dot>
                    {t("حساب تأییدشده", "Verified")}
                  </Badge>
                  {mfaVerified ? (
                    <Badge tone="primary">
                      <ShieldCheck className="h-3 w-3" />
                      MFA AAL2
                    </Badge>
                  ) : null}
                </div>
                {jobTitle ? (
                  <p className="text-xs font-medium text-[var(--text-secondary)]">{jobTitle}</p>
                ) : null}
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
                  <button
                    type="button"
                    onClick={() => void handleCopyEmail()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono hover:border-[var(--primary-border)]"
                  >
                    <Mail className="h-3 w-3" />
                    <span dir="ltr">{user.email}</span>
                    {copiedEmail ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3 opacity-70" />
                    )}
                  </button>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span dir="ltr" className="font-mono">
                      {shiftStart}–{shiftEnd}
                    </span>{" "}
                    ({timezone})
                  </span>
                </div>
              </div>
            </div>

            <div className="w-full max-w-xs space-y-2.5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/80 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold">{t("تکمیل پروفایل کاربری", "Profile Completion")}</span>
                <span className="font-extrabold text-[var(--primary-soft-fg)] tabular-nums">
                  {fmtNum(completionPct)}
                  {isFa ? "٪" : "%"}
                </span>
              </div>
              <Progress value={completionPct} tone={completionPct >= 80 ? "success" : "primary"} />
              <div className="flex flex-wrap gap-1.5">
                {completionChecks.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={[
                      "inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
                      item.done
                        ? "bg-emerald-500/12 text-emerald-400"
                        : "bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                    ].join(" ")}
                  >
                    {item.done ? <CheckCircle2 className="h-2.5 w-2.5" /> : null}
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* 4 Clean Section Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-[var(--border-default)] pb-3">
          {(
            [
              {
                id: "identity",
                label: t("مشخصات فردی و امضا", "Identity & Signature"),
                icon: User,
              },
              {
                id: "schedule",
                label: t("شیفت کاری، ظاهر و زبان", "Shift, Theme & Language"),
                icon: Sliders,
              },
              {
                id: "security",
                label: t("امنیت، رمز عبور و نشست‌ها", "Security & Sessions"),
                icon: Shield,
              },
              {
                id: "workspaces",
                label: t("فضاهای کاری و نقش‌ها", "Workspaces & Roles"),
                icon: Building2,
              },
            ] as const
          ).map((tabItem) => {
            const Icon = tabItem.icon;
            const active = activeTab === tabItem.id;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => {
                  setActiveTab(tabItem.id);
                  setErrorMsg(null);
                }}
                className={[
                  "inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all",
                  active
                    ? "bg-[var(--primary-bg)] text-white shadow-sm"
                    : "border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                ].join(" ")}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tabItem.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: IDENTITY + LIVE CUSTOMER WIDGET CARD PREVIEW */}
        {activeTab === "identity" ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <form onSubmit={(e) => void handleSaveIdentity(e)} className="lg:col-span-8">
              <Card elevated className="space-y-5 p-6">
                <div>
                  <h2 className="text-sm font-bold">
                    {t("ویرایش و تکمیل مشخصات فردی", "Edit Personal Details")}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {t(
                      "نام نمایشی، سمت شغلی و امضای شما در گفتگوهای زنده و آواتار هوشمند نمایش داده می‌شود.",
                      "Your display name, title, and closing signature appear in live chats and your smart avatar.",
                    )}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label={t("نام و نام خانوادگی", "Full Name")}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t("مثلاً: علی فتوحی", "e.g. Ali Fotoohi")}
                    startAdornment={<User className="h-4 w-4" />}
                  />
                  <Input
                    label={t("سمت شغلی یا تخصص", "Job Title / Specialty")}
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder={t(
                      "مثلاً: کارشناس ارشد پشتیبانی فنی",
                      "e.g. Senior Support Engineer",
                    )}
                    startAdornment={<Briefcase className="h-4 w-4" />}
                  />
                  <Input
                    label={t(
                      "شماره داخلی یا تماس سازمانی (اختیاری)",
                      "Work Phone / Ext. (Optional)",
                    )}
                    dir="ltr"
                    value={phoneExt}
                    onChange={(e) => setPhoneExt(e.target.value)}
                    placeholder="+98 21 8800 100"
                    startAdornment={<Phone className="h-4 w-4" />}
                  />
                  <Input
                    label={t("امضای پایان گفتگو (اختیاری)", "Chat Signature (Optional)")}
                    value={chatSignature}
                    onChange={(e) => setChatSignature(e.target.value)}
                    placeholder={t("مثلاً: با احترام، تیم پشتیبانی", "e.g. Best, Support Team")}
                    startAdornment={<MessageSquare className="h-4 w-4" />}
                  />
                </div>

                <Textarea
                  label={t("معرفی کوتاه (Bio — اختیاری)", "Short Bio (Optional)")}
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={t(
                    "توضیح کوتاهی درباره حوزه تخصصی یا دپارتمان خود بنویسید...",
                    "Write a short summary of your specialty or department...",
                  )}
                />

                <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-bold text-[var(--text-secondary)]">
                      <Lock className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
                      {t("آدرس ایمیل تأییدشده (محافظت‌شده)", "Verified Email (DB-Protected)")}
                    </span>
                    <code dir="ltr" className="font-mono text-[var(--text-primary)]">
                      {user.email}
                    </code>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                    {t(
                      "تغییر مستقیم ایمیل روی جدول پروفایل در سطح PostgreSQL مسدود است تا هویت حساب شما با Supabase Auth همگام بماند.",
                      "Direct email mutation on profiles is blocked at PostgreSQL level to preserve Auth integrity.",
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 text-[11px] text-[var(--warning-fg)]">
                  {attachmentNotice}
                </div>

                {errorMsg ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-fg)]"
                  >
                    {errorMsg}
                  </div>
                ) : null}

                <Button type="submit" variant="primary" loading={saving}>
                  {t("ذخیره مشخصات پروفایل", "Save Profile Information")}
                </Button>
              </Card>
            </form>

            {/* Live Customer Widget Card Preview */}
            <Card elevated className="flex flex-col justify-between gap-5 p-6 lg:col-span-4">
              <div className="space-y-3">
                <h2 className="text-sm font-bold">
                  {t("پیش‌نمایش کارت شما در چت مشتری", "Live Customer Chat Card Preview")}
                </h2>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  {t(
                    "مشتریان هنگام گفتگو آواتار هوشمند (تک‌حرفی یا اول نام و فامیلی)، نام و امضای شما را به این شکل می‌بینند:",
                    "Visitors see your smart initials avatar, title, and closing signature like this:",
                  )}
                </p>

                <div className="overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] shadow-lg">
                  <div className="bg-gradient-to-l from-[#4F46E5] to-[#6366F1] p-4 text-white">
                    <div className="flex items-center gap-3">
                      <Avatar
                        name={fullName || user.email || "?"}
                        src={user.avatarUrl ?? null}
                        size="md"
                        status="online"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold">
                          {fullName || t("بدون نام", "Unnamed")}
                        </p>
                        <p className="truncate text-[10px] opacity-85">
                          {jobTitle || t("کارشناس پشتیبانی آنلاین", "Online Support Specialist")}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 text-xs">
                    <div className="rounded-xl bg-[var(--bg-subtle)] p-3 text-[11px] leading-relaxed">
                      {t(
                        "سلام 👋 پیام شما دریافت شد و همین الان در حال بررسی درخواستتان هستم.",
                        "Hi 👋 I received your message and am reviewing it right now.",
                      )}
                      {chatSignature ? (
                        <p className="mt-2 border-t border-[var(--border-default)] pt-1.5 text-[10px] text-[var(--text-muted)]">
                          — {chatSignature}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>

              <Link href="/settings/notifications" className="block">
                <Button
                  variant="secondary"
                  className="w-full justify-start"
                  leftIcon={<Bell className="h-4 w-4" />}
                >
                  {t("مدیریت ترجیحات اعلان‌ها", "Notification Preferences")}
                </Button>
              </Link>
            </Card>
          </div>
        ) : null}

        {/* TAB 2: WORK SHIFT, THEME & LANGUAGE */}
        {activeTab === "schedule" ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <form onSubmit={(e) => void handleSaveSchedule(e)} className="lg:col-span-7">
              <Card elevated className="space-y-5 p-6">
                <div>
                  <h2 className="text-sm font-bold">
                    {t("برنامه شیفت کاری و ظرفیت پاسخ‌گویی", "Working Hours & Chat Capacity")}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {t(
                      "تنظیم منطقه زمانی، ساعات حضور و حداکثر تعداد گفتگوهای هم‌زمان شما.",
                      "Set your timezone, shift window, workdays, and concurrent chat capacity.",
                    )}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-3">
                    <CustomSelect
                      label={t("منطقه زمانی (Timezone)", "Timezone")}
                      value={timezone}
                      onChange={setTimezone}
                      options={[...TIMEZONE_OPTIONS]}
                    />
                  </div>
                  <Input
                    label={t("شروع شیفت", "Shift Start")}
                    type="time"
                    dir="ltr"
                    value={shiftStart}
                    onChange={(e) => setShiftStart(e.target.value)}
                  />
                  <Input
                    label={t("پایان شیفت", "Shift End")}
                    type="time"
                    dir="ltr"
                    value={shiftEnd}
                    onChange={(e) => setShiftEnd(e.target.value)}
                  />
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      {t(
                        `ظرفیت هم‌زمان (${fmtNum(maxConcurrentChats)})`,
                        `Max Chats (${maxConcurrentChats})`,
                      )}
                    </label>
                    <input
                      type="range"
                      min={2}
                      max={15}
                      value={maxConcurrentChats}
                      onChange={(e) => setMaxConcurrentChats(Number(e.target.value))}
                      className="mt-2.5 w-full accent-[#6366F1]"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    {t("روزهای کاری فعال", "Active Workdays")}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {WORKDAY_OPTIONS.map((d) => {
                      const active = workdays.includes(d.key);
                      return (
                        <button
                          key={d.key}
                          type="button"
                          onClick={() => toggleWorkday(d.key)}
                          className={[
                            "cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all",
                            active
                              ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]"
                              : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-muted)]",
                          ].join(" ")}
                        >
                          {isFa ? d.fa : d.en}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Button type="submit" variant="primary" loading={saving}>
                  {t("ذخیره برنامه کاری", "Save Work Schedule")}
                </Button>
              </Card>
            </form>

            <Card elevated className="space-y-5 p-6 lg:col-span-5">
              <h2 className="text-sm font-bold">
                {t("تم رابط کاربری و زبان", "Theme & Language")}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => void handlePersistPreference(locale, "dark")}
                  className={[
                    "cursor-pointer rounded-2xl border p-4 text-start transition-all",
                    theme === "dark"
                      ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)]"
                      : "border-[var(--border-default)] bg-[var(--bg-subtle)]",
                  ].join(" ")}
                >
                  <div className="mb-3 flex h-12 flex-col justify-between rounded-xl border border-white/10 bg-[#090B10] p-2">
                    <span className="h-1.5 w-10 rounded bg-white/25" />
                    <span className="h-2.5 w-14 rounded bg-[#6366F1]/75" />
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <Moon className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
                      {t("حالت تیره", "Dark")}
                    </span>
                    {theme === "dark" ? (
                      <Check className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                    ) : null}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void handlePersistPreference(locale, "light")}
                  className={[
                    "cursor-pointer rounded-2xl border p-4 text-start transition-all",
                    theme === "light"
                      ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)]"
                      : "border-[var(--border-default)] bg-[var(--bg-subtle)]",
                  ].join(" ")}
                >
                  <div className="mb-3 flex h-12 flex-col justify-between rounded-xl border border-slate-200 bg-white p-2">
                    <span className="h-1.5 w-10 rounded bg-slate-300" />
                    <span className="h-2.5 w-14 rounded bg-[#4F46E5]/80" />
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <Sun className="h-3.5 w-3.5 text-amber-400" />
                      {t("حالت روشن", "Light")}
                    </span>
                    {theme === "light" ? (
                      <Check className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                    ) : null}
                  </div>
                </button>
              </div>

              <div className="space-y-2 border-t border-[var(--border-default)] pt-4">
                <button
                  type="button"
                  onClick={() => void handlePersistPreference("fa", theme)}
                  className={[
                    "flex w-full cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-xs font-bold",
                    isFa
                      ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)]"
                      : "border-[var(--border-default)] bg-[var(--bg-subtle)]",
                  ].join(" ")}
                >
                  <span className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                    فارسی (RTL)
                  </span>
                  {isFa ? <Check className="h-4 w-4 text-[var(--primary-soft-fg)]" /> : null}
                </button>
                <button
                  type="button"
                  onClick={() => void handlePersistPreference("en", theme)}
                  className={[
                    "flex w-full cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-xs font-bold",
                    !isFa
                      ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)]"
                      : "border-[var(--border-default)] bg-[var(--bg-subtle)]",
                  ].join(" ")}
                >
                  <span className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                    English (LTR)
                  </span>
                  {!isFa ? <Check className="h-4 w-4 text-[var(--primary-soft-fg)]" /> : null}
                </button>
              </div>
            </Card>
          </div>
        ) : null}

        {/* TAB 3: PASSWORD, MFA & SESSIONS */}
        {activeTab === "security" ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <form onSubmit={(e) => void handleSavePassword(e)} className="lg:col-span-7">
              <Card elevated className="space-y-5 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold">
                      {t("تغییر رمز عبور حساب", "Change Account Password")}
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {t(
                        "تغییر رمز عبور در Audit Log ثبت و مستقیماً توسط Supabase Auth اعمال می‌شود.",
                        "Password updates are audited and applied directly through Supabase Auth.",
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPwd((s) => !s)}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    {showPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {showPwd ? t("مخفی", "Hide") : t("نمایش", "Show")}
                  </button>
                </div>

                <Input
                  label={t("رمز عبور جدید", "New Password")}
                  type={showPwd ? "text" : "password"}
                  dir="ltr"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  startAdornment={<KeyRound className="h-4 w-4" />}
                />

                {newPassword.length > 0 ? (
                  <div className="space-y-2">
                    <Progress
                      value={(pwdScore / 4) * 100}
                      tone={pwdScore >= 4 ? "success" : pwdScore >= 3 ? "warning" : "danger"}
                    />
                    <div className="flex flex-wrap gap-3 text-[11px]">
                      <span className={hasMinLen ? "text-emerald-400" : "text-[var(--text-muted)]"}>
                        {hasMinLen ? "✓" : "•"} {t("حداقل ۸ کاراکتر", "8+ characters")}
                      </span>
                      <span className={hasLetter ? "text-emerald-400" : "text-[var(--text-muted)]"}>
                        {hasLetter ? "✓" : "•"} {t("حروف انگلیسی", "Letters")}
                      </span>
                      <span className={hasNumber ? "text-emerald-400" : "text-[var(--text-muted)]"}>
                        {hasNumber ? "✓" : "•"} {t("حداقل یک عدد", "Number")}
                      </span>
                    </div>
                  </div>
                ) : null}

                <Input
                  label={t("تکرار رمز عبور جدید", "Confirm New Password")}
                  type={showPwd ? "text" : "password"}
                  dir="ltr"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  startAdornment={<KeyRound className="h-4 w-4" />}
                />

                {errorMsg ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-fg)]"
                  >
                    {errorMsg}
                  </div>
                ) : null}

                <Button type="submit" variant="primary" loading={saving}>
                  {t("به‌روزرسانی رمز عبور", "Update Password")}
                </Button>
              </Card>
            </form>

            <div className="space-y-5 lg:col-span-5">
              <Card elevated className="space-y-4 p-6">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-sm font-bold">
                    <Smartphone className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                    {t("احراز هویت TOTP MFA", "TOTP Authenticator MFA")}
                  </h2>
                  <Badge tone={mfaVerified ? "success" : "warning"}>
                    {mfaVerified ? t("فعال (AAL2)", "Active (AAL2)") : t("غیرفعال", "Not Enrolled")}
                  </Badge>
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  {t(
                    "علاوه بر کد Email OTP اجباری، فعال‌سازی Authenticator سطح اطمینان نشست شما را به AAL2 ارتقا می‌دهد.",
                    "In addition to mandatory login Email OTP, enroll an authenticator app for AAL2 assurance.",
                  )}
                </p>
                <Link href="/settings/security/mfa" className="block">
                  <Button variant="secondary" className="w-full">
                    {t("مدیریت TOTP MFA", "Manage TOTP MFA")}
                  </Button>
                </Link>
              </Card>

              <Card elevated className="space-y-4 p-6">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <Laptop className="h-4 w-4 text-[var(--success-fg)]" />
                  {t("نشست‌های فعال و خروج سراسری", "Active Sessions & Global Revoke")}
                </h2>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  {t(
                    "بررسی نشست فعلی و لغو فوری تمام توکن‌های فعال در همه دستگاه‌ها.",
                    "Inspect your active session and immediately revoke all tokens across devices.",
                  )}
                </p>
                <Link href="/settings/security/sessions" className="block">
                  <Button variant="secondary" className="w-full">
                    {t("مدیریت نشست‌های فعال", "Manage Active Sessions")}
                  </Button>
                </Link>
              </Card>
            </div>
          </div>
        ) : null}

        {/* TAB 4: WORKSPACES & ROLES */}
        {activeTab === "workspaces" ? (
          <Card elevated className="space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <Building2 className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                  {t("فضاهای کاری و نقش‌های فعال شما", "Your Active Workspaces & Roles")}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {t(
                    "هر فضای کاری به‌صورت مستقل با PostgreSQL RLS ایزوله شده است.",
                    "Each workspace is independently isolated via PostgreSQL RLS.",
                  )}
                </p>
              </div>
              <Link href="/onboarding?mode=new">
                <Button variant="primary" size="sm">
                  {t("ساخت فضای کاری جدید", "Create Workspace")}
                </Button>
              </Link>
            </div>

            {workspaces.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                {t(
                  "هنوز عضو هیچ فضای کاری نیستید. از دکمه بالا اولین فضای کاری خود را بسازید.",
                  "You do not belong to any active workspace yet.",
                )}
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {workspaces.map((ws) => (
                  <Link
                    key={ws.id}
                    href={`/w/${ws.slug}`}
                    className="flex items-center justify-between rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4 text-xs transition-all hover:border-[var(--primary-border)]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{ws.name}</p>
                      <p
                        dir="ltr"
                        className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]"
                      >
                        /{ws.slug}
                      </p>
                      <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                        {t(
                          `${fmtNum(ws.sitesCount)} وب‌سایت متصل`,
                          `${ws.sitesCount} connected site(s)`,
                        )}
                      </p>
                    </div>
                    <Badge tone="primary">{formatRole(ws.role)}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        ) : null}
      </main>
    </div>
  );
}
