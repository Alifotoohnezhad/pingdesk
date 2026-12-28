"use client";

import React, { useState } from "react";
import {
  Briefcase,
  Camera,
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
  Mail,
  MessageSquare,
  Moon,
  Phone,
  Shield,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Avatar, Badge, Card, Progress } from "@/components/ui/DataDisplay";
import { Input, Switch, Textarea } from "@/components/ui/FormControls";

type DemoProfileTab = "identity" | "schedule" | "security" | "activity";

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

export function DemoProfileView({
  isAgentView,
  availability,
  onChangeAvailability,
  displayName,
  onChangeDisplayName,
  avatarDataUrl,
  onChangeAvatarDataUrl,
  jobTitle,
  onChangeJobTitle,
  bio,
  onChangeBio,
  onBackToDashboard,
}: {
  readonly isAgentView: boolean;
  readonly availability: "online" | "busy" | "away";
  readonly onChangeAvailability: (v: "online" | "busy" | "away") => void;
  readonly displayName: string;
  readonly onChangeDisplayName: (v: string) => void;
  readonly avatarDataUrl: string | null;
  readonly onChangeAvatarDataUrl: (v: string | null) => void;
  readonly jobTitle: string;
  readonly onChangeJobTitle: (v: string) => void;
  readonly bio: string;
  readonly onChangeBio: (v: string) => void;
  readonly onBackToDashboard: () => void;
}) {
  const { locale, theme, toggleLocale, toggleTheme, t, pushToast } = useApp();
  const isFa = locale === "fa";

  const [tab, setTab] = useState<DemoProfileTab>("identity");
  const [phoneExt, setPhoneExt] = useState(isAgentView ? "+98 21 8800 412" : "+98 21 8800 100");
  const [chatSignature, setChatSignature] = useState(
    isAgentView
      ? "ارادتمند، مریم از تیم پشتیبانی فنی PingDesk"
      : "با احترام، تیم پشتیبانی PingDesk",
  );
  const [timezone, setTimezone] = useState("Asia/Tehran");
  const [shiftStart, setShiftStart] = useState("09:00");
  const [shiftEnd, setShiftEnd] = useState("18:00");
  const [workdays, setWorkdays] = useState<readonly string[]>(["sat", "sun", "mon", "tue", "wed"]);
  const [maxConcurrent, setMaxConcurrent] = useState(6);
  const [soundAlerts, setSoundAlerts] = useState(true);
  const [autoAcceptChats, setAutoAcceptChats] = useState(true);

  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const email = isAgentView ? "maryam@pingdesk.demo" : "arash@pingdesk.demo";
  const fmtNum = (n: number) => (isFa ? n.toLocaleString("fa-IR") : n.toLocaleString("en-US"));

  const completionSteps = [
    {
      id: "identity" as const,
      done: displayName.trim().length >= 2,
      label: t("نام کامل", "Full Name"),
    },
    { id: "identity" as const, done: true, label: t("ایمیل تأییدشده", "Verified Email") },
    {
      id: "identity" as const,
      done: jobTitle.trim().length >= 2,
      label: t("سمت شغلی", "Job Title"),
    },
    {
      id: "identity" as const,
      done: chatSignature.trim().length >= 4,
      label: t("امضای گفتگو", "Chat Signature"),
    },
    { id: "schedule" as const, done: workdays.length > 0, label: t("شیفت کاری", "Work Shift") },
  ];
  const completionPct = Math.round(
    (completionSteps.filter((s) => s.done).length / completionSteps.length) * 100,
  );

  const pwdHasLen = newPwd.length >= 8;
  const pwdHasLetter = /[A-Za-z]/.test(newPwd);
  const pwdHasNum = /\d/.test(newPwd);
  const pwdHasExtra = /[A-Z]/.test(newPwd) || /[^A-Za-z0-9]/.test(newPwd);
  const pwdScore = [pwdHasLen, pwdHasLetter, pwdHasNum, pwdHasExtra].filter(Boolean).length;

  const statusAvatar =
    availability === "online" ? "online" : availability === "busy" ? "away" : "offline";

  const toggleWorkday = (dayKey: string) => {
    setWorkdays((prev) =>
      prev.includes(dayKey) ? prev.filter((d) => d !== dayKey) : [...prev, dayKey],
    );
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(true);
      pushToast({ title: t("آدرس ایمیل کپی شد", "Email copied"), variant: "info" });
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleDemoPasswordSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwdHasLen || !pwdHasLetter || !pwdHasNum) {
      pushToast({
        title: t(
          "رمز عبور باید حداقل ۸ کاراکتر شامل حروف انگلیسی و عدد باشد",
          "Password must be 8+ chars with letters and numbers",
        ),
        variant: "danger",
      });
      return;
    }
    if (newPwd !== confirmPwd) {
      pushToast({
        title: t("تکرار رمز عبور جدید مطابقت ندارد", "Password confirmation does not match"),
        variant: "danger",
      });
      return;
    }
    setNewPwd("");
    setConfirmPwd("");
    pushToast({
      title: t("ساختار رمز عبور تأیید شد (محیط دمو)", "Password validated (demo sandbox)"),
      variant: "success",
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 font-sans">
      {/* Executive Glass Cover & Floating Identity Card */}
      <Card elevated className="overflow-hidden">
        <div className="relative h-32 bg-gradient-to-l from-[#4F46E5]/45 via-[#6366F1]/25 to-[#06B6D4]/25 sm:h-40">
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-35"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.28) 1px, transparent 0)",
              backgroundSize: "20px 20px",
            }}
          />
          <div className="relative flex items-center justify-between px-6 pt-4">
            <Badge tone={isAgentView ? "success" : "primary"} dot>
              {isAgentView
                ? t(
                    "پنل مستقل پشتیبان • فروشگاه اصلی PingDesk",
                    "Isolated Site Agent • Flagship Store",
                  )
                : t("مالک فضای کاری • دسترسی کامل", "Workspace Owner • Full Access")}
            </Badge>
            <Button size="sm" variant="secondary" onClick={onBackToDashboard}>
              {t("بازگشت به داشبورد", "Back to Dashboard")}
            </Button>
          </div>
        </div>

        <div className="relative flex flex-wrap items-end justify-between gap-5 px-6 pb-6">
          <div className="-mt-14 flex flex-wrap items-end gap-4">
            {/* Avatar with Camera Overlay */}
            <div className="relative rounded-full bg-[var(--bg-surface)] p-1.5 shadow-2xl">
              <Avatar name={displayName} src={avatarDataUrl} size="xl" status={statusAvatar} />
              <label
                title={t("انتخاب تصویر پروفایل (پیش‌نمایش)", "Choose preview avatar photo")}
                className="absolute bottom-1 end-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-[var(--bg-surface)] bg-[var(--primary-bg)] text-white shadow-md transition-transform hover:scale-105"
              >
                <Camera className="h-3.5 w-3.5" />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === "string") onChangeAvatarDataUrl(reader.result);
                    };
                    reader.readAsDataURL(file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>

            <div className="space-y-1.5 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold sm:text-2xl">{displayName}</h1>
                <Badge tone={isAgentView ? "success" : "primary"}>
                  {isAgentView ? t("پشتیبان (AGENT)", "AGENT") : t("مالک (OWNER)", "OWNER")}
                </Badge>
                {avatarDataUrl ? (
                  <button
                    type="button"
                    onClick={() => onChangeAvatarDataUrl(null)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--danger-border)] bg-[var(--danger-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--danger-fg)]"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                    {t("حذف عکس", "Remove photo")}
                  </button>
                ) : null}
              </div>

              <p className="text-xs font-medium text-[var(--text-secondary)]">
                {jobTitle ||
                  (isAgentView
                    ? t(
                        "کارشناس ارشد پشتیبانی فنی • دپارتمان فنی و باگ",
                        "Senior Technical Agent • Tech Dept",
                      )
                    : t("مدیر محصول و مالک فضای کاری", "Product Lead & Workspace Owner"))}
              </p>

              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
                <button
                  type="button"
                  onClick={() => void handleCopyEmail()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono hover:border-[var(--primary-border)]"
                >
                  <Mail className="h-3 w-3" />
                  <span dir="ltr">{email}</span>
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

          {/* Profile Completion Card */}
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
              {completionSteps.map((st) => (
                <button
                  key={st.label}
                  type="button"
                  onClick={() => setTab(st.id)}
                  className={[
                    "inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors",
                    st.done
                      ? "bg-emerald-500/12 text-emerald-400"
                      : "bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                  ].join(" ")}
                >
                  {st.done ? <CheckCircle2 className="h-2.5 w-2.5" /> : null}
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* 4 Practical Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-default)] pb-3">
        {(
          [
            { id: "identity", label: t("مشخصات فردی و امضا", "Identity & Signature"), icon: User },
            {
              id: "schedule",
              label: t("شیفت کاری، زبان و ظاهر", "Shift, Language & Theme"),
              icon: Sliders,
            },
            {
              id: "security",
              label: t("امنیت، رمز عبور و نشست‌ها", "Security & Sessions"),
              icon: Shield,
            },
            {
              id: "activity",
              label: t("آمار فردی و مجوزها", "Stats & Permissions"),
              icon: Sparkles,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={[
                "inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all",
                active
                  ? "bg-[var(--primary-bg)] text-white shadow-sm"
                  : "border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
              ].join(" ")}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: IDENTITY + LIVE CUSTOMER WIDGET CARD PREVIEW */}
      {tab === "identity" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card elevated className="space-y-5 p-6 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold">
                  {t("ویرایش و تکمیل مشخصات فردی", "Edit Personal Identity")}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {t(
                    "اطلاعات زیر روی آواتار هوشمند، هدر گفتگوها و کارت معرفی شما برای مشتریان نمایش داده می‌شود.",
                    "These details power your smart initials avatar, chat header, and customer-facing specialist card.",
                  )}
                </p>
              </div>
              {/* Quick Availability Selector */}
              <div className="inline-flex rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1 text-[11px]">
                {(
                  [
                    { id: "online", label: t("آنلاین", "Online"), dot: "bg-emerald-400" },
                    { id: "busy", label: t("مشغول", "Busy"), dot: "bg-amber-400" },
                    { id: "away", label: t("استراحت", "Away"), dot: "bg-slate-400" },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onChangeAvailability(st.id)}
                    className={[
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold",
                      availability === st.id
                        ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-muted)]",
                    ].join(" ")}
                  >
                    <span className={`h-2 w-2 rounded-full ${st.dot}`} />
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t("نام و نام خانوادگی", "Full Name")}
                value={displayName}
                onChange={(e) => onChangeDisplayName(e.target.value)}
                startAdornment={<User className="h-4 w-4" />}
              />
              <Input
                label={t("سمت شغلی یا تخصص", "Job Title / Specialty")}
                value={jobTitle}
                onChange={(e) => onChangeJobTitle(e.target.value)}
                placeholder={t("مثلاً: کارشناس ارشد پشتیبانی فنی", "e.g. Senior Technical Agent")}
                startAdornment={<Briefcase className="h-4 w-4" />}
              />
              <Input
                label={t("تلفن داخلی یا شماره تماس سازمانی", "Internal Ext. / Work Phone")}
                dir="ltr"
                value={phoneExt}
                onChange={(e) => setPhoneExt(e.target.value)}
                startAdornment={<Phone className="h-4 w-4" />}
              />
              <Input
                label={t("امضای خودکار پایان گفتگو", "Chat Closing Signature")}
                value={chatSignature}
                onChange={(e) => setChatSignature(e.target.value)}
                startAdornment={<MessageSquare className="h-4 w-4" />}
              />
            </div>

            <Textarea
              label={t("معرفی کوتاه (Bio)", "Short Bio")}
              rows={3}
              value={bio}
              onChange={(e) => onChangeBio(e.target.value)}
              placeholder={t(
                "توضیح کوتاهی درباره تخصص فنی و حوزه پاسخ‌گویی خود بنویسید...",
                "Write a short summary of your support domain and specialty...",
              )}
            />

            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-bold text-[var(--text-secondary)]">
                  <Lock className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
                  {t(
                    "ایمیل رسمی حساب (قفل‌شده در دیتابیس)",
                    "Verified Account Email (DB-Protected)",
                  )}
                </span>
                <code dir="ltr" className="font-mono text-[var(--text-primary)]">
                  {email}
                </code>
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                {t(
                  "برای جلوگیری از جعل هویت، تغییر مستقیم ایمیل در جدول پروفایل توسط سیاست‌های PostgreSQL مسدود است.",
                  "Direct profile email edits are blocked at the PostgreSQL boundary to preserve Auth integrity.",
                )}
              </p>
            </div>

            <Button
              variant="primary"
              onClick={() =>
                pushToast({
                  title: t("مشخصات پروفایل با موفقیت ذخیره شد", "Profile details saved"),
                  variant: "success",
                })
              }
            >
              {t("ذخیره تغییرات مشخصات", "Save Profile Changes")}
            </Button>
          </Card>

          {/* Live Customer-Facing Specialist Card Preview */}
          <Card elevated className="flex flex-col justify-between gap-5 p-6 lg:col-span-4">
            <div className="space-y-3">
              <h2 className="text-sm font-bold">
                {t("نمای زنده کارت شما در ویجت مشتری", "Live Customer Widget Card Preview")}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {t(
                  "مشتریان هنگام گفتگو دقیقاً آواتار هوشمند، نام، وضعیت حضور و امضای شما را به این شکل می‌بینند:",
                  "Visitors see your smart avatar, role, live presence, and signature like this inside chat:",
                )}
              </p>

              <div className="overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] shadow-lg">
                <div className="bg-gradient-to-l from-[#4F46E5] to-[#6366F1] p-4 text-white">
                  <div className="flex items-center gap-3">
                    <Avatar
                      name={displayName}
                      src={avatarDataUrl}
                      size="md"
                      status={statusAvatar}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold">{displayName}</p>
                      <p className="truncate text-[10px] opacity-85">
                        {jobTitle || t("کارشناس پشتیبانی آنلاین", "Online Support Specialist")}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="space-y-2.5 p-4 text-xs">
                  <div className="rounded-xl bg-[var(--bg-subtle)] p-3 text-[11px] leading-relaxed">
                    {t(
                      "سلام 👋 پیام شما دریافت شد و همین الان در حال بررسی درخواستتان هستم.",
                      "Hi 👋 I received your message and I am looking into it right now.",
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

            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-[11px] text-[var(--text-muted)]">
              {t(
                "نکته: اگر عکس نداشته باشید، نام یک‌بخشی حرف اول (مثلاً «م») و نام دوبخشی حرف اول نام و فامیلی (مثلاً «م ح») را نمایش می‌دهد.",
                "Tip: Without a photo, single-word names display 1 initial and multi-word names display first + last initials.",
              )}
            </div>
          </Card>
        </div>
      ) : null}

      {/* TAB 2: WORK SHIFT, CAPACITY, LANGUAGE & THEME */}
      {tab === "schedule" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card elevated className="space-y-5 p-6 lg:col-span-7">
            <div>
              <h2 className="text-sm font-bold">
                {t("برنامه شیفت کاری و ظرفیت پاسخ‌گویی", "Working Hours & Chat Capacity")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {t(
                  "تعیین منطقه زمانی، روزهای کاری، ساعات شیفت و سقف گفتگوهای هم‌زمان شما.",
                  "Configure your timezone, active workdays, shift window, and concurrent chat limit.",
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
                  {t(`ظرفیت هم‌زمان (${fmtNum(maxConcurrent)})`, `Max Chats (${maxConcurrent})`)}
                </label>
                <input
                  type="range"
                  min={2}
                  max={12}
                  value={maxConcurrent}
                  onChange={(e) => setMaxConcurrent(Number(e.target.value))}
                  className="mt-2.5 w-full accent-[#6366F1]"
                />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                {t("روزهای فعال شیفت", "Active Workdays")}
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

            <div className="space-y-3 border-t border-[var(--border-default)] pt-4">
              <Switch
                checked={autoAcceptChats}
                onChange={setAutoAcceptChats}
                label={t("تخصیص خودکار گفتگو در ساعات شیفت", "Auto-assign chats during shift")}
              />
              <Switch
                checked={soundAlerts}
                onChange={setSoundAlerts}
                label={t(
                  "پخش صدای اعلان هنگام پیام جدید مشتری",
                  "Play audio chime on new customer message",
                )}
              />
            </div>

            <Button
              variant="primary"
              onClick={() =>
                pushToast({
                  title: t(
                    "برنامه شیفت و ترجیحات کاری ذخیره شد",
                    "Work schedule & preferences saved",
                  ),
                  variant: "success",
                })
              }
            >
              {t("ذخیره برنامه کاری", "Save Work Schedule")}
            </Button>
          </Card>

          {/* Theme & Language Visual Selector */}
          <Card elevated className="space-y-5 p-6 lg:col-span-5">
            <h2 className="text-sm font-bold">{t("ظاهر و زبان پنل", "Appearance & Language")}</h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  if (theme !== "dark") toggleTheme();
                }}
                className={[
                  "cursor-pointer rounded-2xl border p-3.5 text-start transition-all",
                  theme === "dark"
                    ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)]"
                    : "border-[var(--border-default)] bg-[var(--bg-subtle)]",
                ].join(" ")}
              >
                <div className="mb-2.5 flex h-12 flex-col justify-between rounded-lg border border-white/10 bg-[#090B10] p-2">
                  <span className="h-1.5 w-8 rounded bg-white/25" />
                  <span className="h-2 w-12 rounded bg-[#6366F1]/80" />
                </div>
                <span className="flex items-center gap-1.5 text-xs font-bold">
                  <Moon className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
                  {t("حالت تیره", "Dark")}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (theme !== "light") toggleTheme();
                }}
                className={[
                  "cursor-pointer rounded-2xl border p-3.5 text-start transition-all",
                  theme === "light"
                    ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)]"
                    : "border-[var(--border-default)] bg-[var(--bg-subtle)]",
                ].join(" ")}
              >
                <div className="mb-2.5 flex h-12 flex-col justify-between rounded-lg border border-slate-200 bg-white p-2">
                  <span className="h-1.5 w-8 rounded bg-slate-300" />
                  <span className="h-2 w-12 rounded bg-[#4F46E5]/80" />
                </div>
                <span className="flex items-center gap-1.5 text-xs font-bold">
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  {t("حالت روشن", "Light")}
                </span>
              </button>
            </div>

            <div className="space-y-2 border-t border-[var(--border-default)] pt-4">
              <button
                type="button"
                onClick={() => {
                  if (!isFa) toggleLocale();
                }}
                className={[
                  "flex w-full cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold",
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
                onClick={() => {
                  if (isFa) toggleLocale();
                }}
                className={[
                  "flex w-full cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold",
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

      {/* TAB 3: SECURITY, PASSWORD STRENGTH & ACTIVE SESSIONS */}
      {tab === "security" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleDemoPasswordSave} className="lg:col-span-7">
            <Card elevated className="space-y-4 p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">{t("تغییر رمز عبور امن", "Update Password")}</h2>
                <button
                  type="button"
                  onClick={() => setShowPwd((s) => !s)}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showPwd ? t("مخفی کردن", "Hide") : t("نمایش", "Show")}
                </button>
              </div>
              <Input
                label={t("رمز عبور جدید", "New Password")}
                type={showPwd ? "text" : "password"}
                dir="ltr"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="••••••••"
                startAdornment={<KeyRound className="h-4 w-4" />}
              />
              {newPwd.length > 0 ? (
                <div className="space-y-2">
                  <Progress
                    value={(pwdScore / 4) * 100}
                    tone={pwdScore >= 4 ? "success" : pwdScore >= 3 ? "warning" : "danger"}
                  />
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <span className={pwdHasLen ? "text-emerald-400" : "text-[var(--text-muted)]"}>
                      {pwdHasLen ? "✓" : "•"} {t("حداقل ۸ کاراکتر", "8+ chars")}
                    </span>
                    <span
                      className={pwdHasLetter ? "text-emerald-400" : "text-[var(--text-muted)]"}
                    >
                      {pwdHasLetter ? "✓" : "•"} {t("حروف انگلیسی", "Letters")}
                    </span>
                    <span className={pwdHasNum ? "text-emerald-400" : "text-[var(--text-muted)]"}>
                      {pwdHasNum ? "✓" : "•"} {t("حداقل یک عدد", "Number")}
                    </span>
                  </div>
                </div>
              ) : null}
              <Input
                label={t("تکرار رمز عبور جدید", "Confirm New Password")}
                type={showPwd ? "text" : "password"}
                dir="ltr"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                placeholder="••••••••"
                startAdornment={<KeyRound className="h-4 w-4" />}
              />
              <Button type="submit" variant="primary" size="sm">
                {t("تأیید و تغییر رمز عبور", "Save New Password")}
              </Button>
            </Card>
          </form>

          <div className="space-y-4 lg:col-span-5">
            <Card elevated className="space-y-3 p-5 text-xs">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                {t("لایه‌های احراز هویت فعال", "Active Authentication Layers")}
              </h2>
              <div className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5">
                <span>{t("کد یک‌بارمصرف ایمیلی (Email OTP)", "Email OTP (HMAC-SHA256)")}</span>
                <Badge tone="success">{t("اجباری و فعال", "Active")}</Badge>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5">
                <span>{t("اپلیکیشن Authenticator (TOTP)", "TOTP Authenticator MFA")}</span>
                <Badge tone="info">{t("اختیاری AAL2", "Optional AAL2")}</Badge>
              </div>
            </Card>

            <Card elevated className="space-y-3 p-5 text-xs">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Laptop className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                {t("نشست‌های فعال", "Active Sessions")}
              </h2>
              <div className="rounded-xl border border-[var(--primary-soft-border)] bg-[var(--primary-soft-bg)]/40 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold">
                    {t("مرورگر فعلی • نشست جاری", "Current Browser • Active Session")}
                  </span>
                  <Badge tone="success">{t("آنلاین", "Current")}</Badge>
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  {t(
                    "با خروج از حساب، تمام توکن‌های نشست و کوکی‌های احراز هویت بلافاصله پاک می‌شوند.",
                    "Signing out immediately revokes session tokens and clears all auth cookies.",
                  )}
                </p>
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {/* TAB 4: PERSONAL ACTIVITY & RBAC MATRIX */}
      {tab === "activity" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card elevated className="space-y-4 p-6 lg:col-span-6">
            <h2 className="text-sm font-bold">
              {t("خلاصه عملکرد فردی هفته اخیر", "Personal 7-Day Performance Summary")}
            </h2>
            <div className="grid grid-cols-2 gap-3 text-center text-xs">
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
                <p className="text-2xl font-extrabold text-[var(--primary-soft-fg)] tabular-nums">
                  {fmtNum(isAgentView ? 94 : 142)}
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  {t("گفتگوی حل‌شده", "Resolved Chats")}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
                <p className="text-2xl font-extrabold text-cyan-400 tabular-nums">
                  {isAgentView ? t("۳۱ ثانیه", "31s") : t("۲۶ ثانیه", "26s")}
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  {t("میانگین اولین پاسخ", "Avg. FRT")}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
                <p className="text-2xl font-extrabold text-emerald-400 tabular-nums">
                  {isAgentView ? (isFa ? "۹۷.۸٪" : "97.8%") : isFa ? "۹۸.۴٪" : "98.4%"}
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  {t("انطباق با SLA", "SLA Compliance")}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
                <p className="text-2xl font-extrabold text-amber-400 tabular-nums">
                  {isAgentView ? (isFa ? "۴.۹۱" : "4.91") : isFa ? "۴.۹۶" : "4.96"} ★
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  {t("میانگین رضایت CSAT", "Avg. CSAT")}
                </p>
              </div>
            </div>
          </Card>

          <Card elevated className="space-y-4 p-6 text-xs lg:col-span-6">
            <h2 className="text-sm font-bold">
              {t(
                `دامنه دسترسی و مجوزها (${isAgentView ? "پشتیبان — AGENT" : "مالک — OWNER"})`,
                `Access Scope & Permissions (${isAgentView ? "AGENT" : "OWNER"})`,
              )}
            </h2>
            <div className="space-y-2">
              {[
                {
                  allowed: true,
                  label: t(
                    isAgentView
                      ? "پاسخ به گفتگوهای محول‌شده در سایت فروشگاه اصلی"
                      : "مشاهده و پاسخ به کل گفتگوهای تمام سایت‌ها",
                    isAgentView
                      ? "Reply to assigned chats in PingDesk Flagship Store"
                      : "Read & reply across all site conversations",
                  ),
                },
                {
                  allowed: true,
                  label: t(
                    "ثبت یادداشت داخلی تیمی (مخفی از مشتری)",
                    "Write private internal team notes",
                  ),
                },
                {
                  allowed: !isAgentView,
                  label: t(
                    "تغییر مسئول گفتگو و ارجاع بین کارشناسان",
                    "Reassign conversations across agents",
                  ),
                },
                {
                  allowed: !isAgentView,
                  label: t(
                    "مدیریت استودیو ویجت، دپارتمان‌ها و دامنه‌های مجاز CSP",
                    "Manage Widget Studio, departments & CSP allow-lists",
                  ),
                },
                {
                  allowed: !isAgentView,
                  label: t(
                    "دعوت اعضای جدید تیم و مدیریت اشتراک فضای کاری",
                    "Invite team members & manage workspace billing",
                  ),
                },
              ].map((perm) => (
                <div
                  key={perm.label}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5"
                >
                  <span
                    className={
                      perm.allowed ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
                    }
                  >
                    {perm.label}
                  </span>
                  <Badge tone={perm.allowed ? "success" : "danger"}>
                    {perm.allowed ? t("مجاز", "Allowed") : t("مسدود", "Restricted")}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
