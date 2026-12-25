"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  History,
  MessageSquare,
  Moon,
  Paperclip,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Sun,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { ColorPickerPro } from "@/components/ui/ColorPickerPro";
import { Badge, Breadcrumb, Card } from "@/components/ui/DataDisplay";
import { Input, SegmentedControl, Switch, Textarea } from "@/components/ui/FormControls";
import { getAutoContrastForeground, hexWithOpacityToRgba } from "@/lib/utils/color";
import type { WidgetConfigDto } from "@/lib/validation/schemas";

interface VersionEntry {
  readonly version: number;
  readonly timestampFa: string;
  readonly timestampEn: string;
  readonly snapshot: WidgetConfigDto;
}

const DEFAULT_HEADER_FA = "پشتیبانی آنلاین سایت";
const DEFAULT_HEADER_EN = "Live Site Support";
const DEFAULT_WELCOME_FA = "سلام 👋 هر سوالی دارید بپرسید؛ تیم ما در کمتر از یک دقیقه پاسخ می‌دهد.";
const DEFAULT_WELCOME_EN = "Hi 👋 Ask us anything — our team typically replies in under a minute.";

const INITIAL_CONFIG: WidgetConfigDto = {
  brandHex: "#4F46E5",
  opacity: 100,
  widgetTheme: "dark",
  launcherStyle: "bubble",
  position: "end",
  offsetX: 20,
  offsetY: 20,
  borderRadius: 22,
  headerTitle: DEFAULT_HEADER_FA,
  welcomeMessage: DEFAULT_WELCOME_FA,
  enableDeptRouting: true,
  enableOfflineForm: true,
  enableAttachments: true,
  enableTeamAvatars: true,
  showBranding: true,
};

export function WidgetStudioClient({
  workspaceSlug,
  siteId,
}: {
  readonly workspaceSlug: string;
  readonly siteId: string;
}) {
  const { locale, t, pushToast } = useApp();
  const isFa = locale === "fa";

  const [config, setConfig] = useState<WidgetConfigDto>(INITIAL_CONFIG);
  const [headerTouched, setHeaderTouched] = useState(false);
  const [welcomeTouched, setWelcomeTouched] = useState(false);
  const [hostBg, setHostBg] = useState<"dark" | "light">("dark");
  const [previewOnline, setPreviewOnline] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [versions, setVersions] = useState<readonly VersionEntry[]>([
    {
      version: 1,
      timestampFa: "امروز ۱۲:۰۰",
      timestampEn: "Today 12:00",
      snapshot: INITIAL_CONFIG,
    },
  ]);

  const effectiveHeaderTitle = headerTouched
    ? config.headerTitle
    : isFa
      ? DEFAULT_HEADER_FA
      : DEFAULT_HEADER_EN;
  const effectiveWelcomeMessage = welcomeTouched
    ? config.welcomeMessage
    : isFa
      ? DEFAULT_WELCOME_FA
      : DEFAULT_WELCOME_EN;

  const headerBg = hexWithOpacityToRgba(config.brandHex, config.opacity);
  const headerFg = getAutoContrastForeground(config.brandHex);
  const isWidgetDark = config.widgetTheme === "dark";

  const handlePublish = () => {
    const nextVersion = (versions[0]?.version ?? 0) + 1;
    const now = new Date();
    setVersions((prev) => [
      {
        version: nextVersion,
        timestampFa: now.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }),
        timestampEn: now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
        snapshot: {
          ...config,
          headerTitle: effectiveHeaderTitle,
          welcomeMessage: effectiveWelcomeMessage,
        },
      },
      ...prev,
    ]);
    pushToast({
      title: t(
        `نسخه v${nextVersion} ویجت با موفقیت منتشر شد`,
        `Widget v${nextVersion} published successfully`,
      ),
      description: t(
        "تغییرات روی تمام سایت‌های مجاز اعمال می‌شود.",
        "Live changes will propagate across all allowed domains.",
      ),
      variant: "success",
    });
  };

  const handleRollback = (v: VersionEntry) => {
    setConfig({ ...v.snapshot });
    setHeaderTouched(true);
    setWelcomeTouched(true);
    pushToast({
      title: t(`بازگشت به نسخه v${v.version}`, `Restored snapshot v${v.version}`),
      description: t(
        "تنظیمات بارگذاری شد. برای اعمال عمومی دکمه انتشار را بزنید.",
        "Configuration loaded into draft. Click Publish to roll out live.",
      ),
      variant: "info",
    });
  };

  const renderLauncher = () => {
    const style = { backgroundColor: headerBg, color: headerFg };
    switch (config.launcherStyle) {
      case "bubble":
        return (
          <button
            type="button"
            onClick={() => setPreviewOpen((p) => !p)}
            style={style}
            aria-label={t("باز/بسته کردن چت", "Toggle chat")}
            className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full shadow-xl transition-transform hover:scale-105"
          >
            <MessageSquare className="h-6 w-6" />
          </button>
        );
      case "squircle":
        return (
          <button
            type="button"
            onClick={() => setPreviewOpen((p) => !p)}
            style={style}
            aria-label={t("باز/بسته کردن چت", "Toggle chat")}
            className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-2xl shadow-xl transition-transform hover:scale-105"
          >
            <MessageSquare className="h-6 w-6" />
          </button>
        );
      case "pill":
        return (
          <button
            type="button"
            onClick={() => setPreviewOpen((p) => !p)}
            style={style}
            className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full px-5 text-xs font-bold shadow-xl transition-transform hover:scale-105"
          >
            <MessageSquare className="h-4 w-4" />
            <span>{t("گفتگوی آنلاین", "Live Chat")}</span>
          </button>
        );
      case "card":
        return (
          <button
            type="button"
            onClick={() => setPreviewOpen((p) => !p)}
            style={style}
            className="flex cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 text-start shadow-xl transition-transform hover:scale-[1.02]"
          >
            <MessageSquare className="h-5 w-5 shrink-0" />
            <div>
              <p className="text-xs font-bold">{t("نیاز به راهنمایی دارید؟", "Need help?")}</p>
              <p className="text-[10px] opacity-85">
                {t("پاسخ‌گویی آنلاین در کمتر از ۱ دقیقه", "Online replies in under 1 min")}
              </p>
            </div>
          </button>
        );
      case "tab":
        return (
          <button
            type="button"
            onClick={() => setPreviewOpen((p) => !p)}
            style={style}
            className="inline-flex cursor-pointer items-center gap-2 rounded-t-xl px-4 py-2 text-xs font-bold shadow-xl"
          >
            <MessageSquare className="h-4 w-4" />
            <span>{t("پشتیبانی", "Support")}</span>
          </button>
        );
    }
  };

  const avatars = isFa ? ["ع", "ن"] : ["A", "N"];

  return (
    <div className="space-y-6" data-site={siteId}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: workspaceSlug, href: `/w/${workspaceSlug}` },
              { label: t("استودیو ویجت", "Widget Studio") },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">
            {t("استودیو شخصی‌سازی ویجت چت", "Chat Widget Customization Studio")}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {t(
              "رنگ برند، مدل دکمه لانچر و ماژول‌های فعال ویجت را تنظیم کنید و پیش از انتشار به صورت زنده ببینید.",
              "Configure brand colors, launcher styles, and modular features with real-time preview before publishing.",
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            leftIcon={<Save className="h-4 w-4" />}
            onClick={() =>
              pushToast({ title: t("پیش‌نویس ذخیره شد", "Draft saved"), variant: "info" })
            }
          >
            {t("ذخیره پیش‌نویس", "Save Draft")}
          </Button>
          <Button
            variant="primary"
            leftIcon={<Sparkles className="h-4 w-4" />}
            onClick={handlePublish}
          >
            {t(
              `انتشار نسخه v${(versions[0]?.version ?? 0) + 1}`,
              `Publish v${(versions[0]?.version ?? 0) + 1}`,
            )}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls Column */}
        <div className="space-y-5 lg:col-span-5">
          <ColorPickerPro
            hex={config.brandHex}
            opacity={config.opacity}
            onChangeHex={(brandHex) => setConfig((c) => ({ ...c, brandHex }))}
            onChangeOpacity={(opacity) => setConfig((c) => ({ ...c, opacity }))}
          />

          <Card className="space-y-4 p-4">
            <h2 className="text-sm font-bold">
              {t("ظاهر، مدل دکمه و موقعیت", "Appearance, Launcher & Position")}
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-xs text-[var(--text-secondary)]">
                  {t("تم پنجره ویجت", "Widget Theme")}
                </p>
                <SegmentedControl
                  size="sm"
                  value={config.widgetTheme}
                  onChange={(widgetTheme) => setConfig((c) => ({ ...c, widgetTheme }))}
                  options={[
                    { value: "dark", label: t("تیره", "Dark") },
                    { value: "light", label: t("روشن", "Light") },
                  ]}
                />
              </div>
              <div>
                <p className="mb-1.5 text-xs text-[var(--text-secondary)]">
                  {t("گوشه صفحه", "Screen Corner")}
                </p>
                <SegmentedControl
                  size="sm"
                  value={config.position}
                  onChange={(position) => setConfig((c) => ({ ...c, position }))}
                  options={[
                    { value: "end", label: t("انتها", "End") },
                    { value: "start", label: t("ابتدا", "Start") },
                  ]}
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs text-[var(--text-secondary)]">
                {t("مدل دکمه لانچر (۵ استایل)", "Launcher Style (5 presets)")}
              </p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {(
                  [
                    { v: "bubble", label: t("دایره‌ای", "Bubble") },
                    { v: "squircle", label: t("مربعی", "Squircle") },
                    { v: "pill", label: t("کپسولی", "Pill") },
                    { v: "card", label: t("کارتی", "Card") },
                    { v: "tab", label: t("لبه‌ای", "Tab") },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.v}
                    type="button"
                    onClick={() => setConfig((c) => ({ ...c, launcherStyle: item.v }))}
                    className={[
                      "cursor-pointer rounded-xl border py-2 text-xs font-medium transition-all",
                      config.launcherStyle === item.v
                        ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]"
                        : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                    ].join(" ")}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <Input
              label={t("عنوان هدر ویجت", "Widget Header Title")}
              value={effectiveHeaderTitle}
              onChange={(e) => {
                setHeaderTouched(true);
                setConfig((c) => ({ ...c, headerTitle: e.target.value }));
              }}
            />
            <Textarea
              label={t("پیام خوش‌آمدگویی", "Welcome Message")}
              value={effectiveWelcomeMessage}
              onChange={(e) => {
                setWelcomeTouched(true);
                setConfig((c) => ({ ...c, welcomeMessage: e.target.value }));
              }}
            />
          </Card>

          {/* 5 Modular ON/OFF Feature Toggles */}
          <Card className="space-y-4 p-4">
            <h2 className="text-sm font-bold">
              {t("ماژول‌های قابل فعال/غیرفعال‌سازی", "Modular Feature Switches")}
            </h2>
            <Switch
              label={t("مسیریابی دپارتمان‌ها", "Department Routing")}
              description={t(
                "مشتری پیش از شروع چت، بخش مرتبط (فروش، فنی و...) را انتخاب کند",
                "Let visitors pick a department before starting a live chat",
              )}
              checked={config.enableDeptRouting}
              onChange={(enableDeptRouting) => setConfig((c) => ({ ...c, enableDeptRouting }))}
            />
            <Switch
              label={t("فرم پیام آفلاین", "Offline Message Form")}
              description={t(
                "در ساعات غیرکاری فرم ثبت ایمیل و پیام نمایش داده شود",
                "Display an email capture form when agents are offline",
              )}
              checked={config.enableOfflineForm}
              onChange={(enableOfflineForm) => setConfig((c) => ({ ...c, enableOfflineForm }))}
            />
            <Switch
              label={t("ارسال فایل و پیوست", "File Attachments")}
              description={t(
                "امکان آپلود امن عکس و PDF با بررسی Magic Bytes",
                "Allow Magic-Bytes validated image and PDF uploads",
              )}
              checked={config.enableAttachments}
              onChange={(enableAttachments) => setConfig((c) => ({ ...c, enableAttachments }))}
            />
            <Switch
              label={t("نمایش آواتار تیم پشتیبانی", "Team Avatars")}
              description={t(
                "آواتار کارشناسان آنلاین در هدر ویجت نمایش داده شود",
                "Show online specialist avatars inside the widget header",
              )}
              checked={config.enableTeamAvatars}
              onChange={(enableTeamAvatars) => setConfig((c) => ({ ...c, enableTeamAvatars }))}
            />
            <Switch
              label={t("نمایش برندینگ Powered by PingDesk", "Show Powered by PingDesk")}
              description={t(
                "در پلن‌های پیشرفته قابل غیرفعال‌سازی است",
                "Optional footer badge removable on higher plans",
              )}
              checked={config.showBranding}
              onChange={(showBranding) => setConfig((c) => ({ ...c, showBranding }))}
            />
          </Card>

          {/* Version History & Rollback */}
          <Card className="space-y-3 p-4">
            <div className="flex items-center gap-2 text-sm font-bold">
              <History className="h-4 w-4 text-[var(--primary-soft-fg)]" />
              <span>{t("تاریخچه نسخه‌ها و بازگشت (Rollback)", "Version History & Rollback")}</span>
            </div>
            <div className="space-y-2">
              {versions.map((v, i) => (
                <div
                  key={v.version}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: v.snapshot.brandHex }}
                    />
                    <span className="font-mono font-bold">v{v.version}</span>
                    <span className="text-[var(--text-muted)]">
                      {isFa ? v.timestampFa : v.timestampEn}
                    </span>
                    {i === 0 ? <Badge tone="success">{t("منتشرشده", "Published")}</Badge> : null}
                  </div>
                  {i > 0 ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<RotateCcw className="h-3 w-3" />}
                      onClick={() => handleRollback(v)}
                    >
                      {t("بازگشت", "Rollback")}
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Realistic Simulated Website Live Preview Column */}
        <div className="lg:col-span-7">
          <div className="sticky inset-bs-6 overflow-hidden rounded-3xl border border-[var(--border-strong)] shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                <span
                  dir="ltr"
                  className="ms-2 rounded-md bg-[var(--bg-subtle)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)]"
                >
                  https://your-customer-site.com
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewOnline((o) => !o)}
                  className="cursor-pointer rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px]"
                >
                  {t("حالت تیم:", "Team:")}{" "}
                  {previewOnline ? t("آنلاین 🟢", "Online 🟢") : t("آفلاین 🟠", "Offline 🟠")}
                </button>
                <button
                  type="button"
                  onClick={() => setHostBg((b) => (b === "dark" ? "light" : "dark"))}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px]"
                >
                  {hostBg === "dark" ? (
                    <Sun className="h-3.5 w-3.5" />
                  ) : (
                    <Moon className="h-3.5 w-3.5" />
                  )}
                  {hostBg === "dark" ? t("سایت روشن", "Light Host") : t("سایت تیره", "Dark Host")}
                </button>
              </div>
            </div>

            <div
              className={[
                "relative flex min-h-[620px] flex-col justify-between p-6 transition-colors",
                hostBg === "dark" ? "bg-[#0B0E17] text-slate-200" : "bg-[#F8FAFC] text-slate-800",
              ].join(" ")}
            >
              <div className="space-y-4 opacity-45 select-none">
                <div className="flex items-center justify-between">
                  <div className="h-5 w-28 rounded-lg bg-current opacity-20" />
                  <div className="flex gap-3">
                    <div className="h-3 w-14 rounded bg-current opacity-15" />
                    <div className="h-3 w-14 rounded bg-current opacity-15" />
                    <div className="h-3 w-14 rounded bg-current opacity-15" />
                  </div>
                </div>
                <div className="mt-8 h-8 w-64 rounded-xl bg-current opacity-20" />
                <div className="h-4 w-80 rounded bg-current opacity-15" />
                <div className="grid grid-cols-3 gap-4 pt-4">
                  <div className="h-24 rounded-2xl bg-current opacity-10" />
                  <div className="h-24 rounded-2xl bg-current opacity-10" />
                  <div className="h-24 rounded-2xl bg-current opacity-10" />
                </div>
              </div>

              <div
                className={[
                  "mt-auto flex flex-col gap-3",
                  config.position === "end" ? "items-end" : "items-start",
                ].join(" ")}
              >
                {previewOpen ? (
                  <div
                    style={{
                      borderRadius: `${config.borderRadius}px`,
                      boxShadow: "var(--shadow-floating)",
                    }}
                    className={[
                      "w-full max-w-[350px] overflow-hidden border transition-all",
                      isWidgetDark
                        ? "border-[#202636] bg-[#11141C] text-[#F3F4F6]"
                        : "border-[#E2E8F0] bg-white text-[#0F172A]",
                    ].join(" ")}
                  >
                    <div style={{ backgroundColor: headerBg, color: headerFg }} className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-bold">{effectiveHeaderTitle}</p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] opacity-90">
                            <span
                              className={[
                                "h-2 w-2 rounded-full",
                                previewOnline ? "bg-emerald-300" : "bg-amber-300",
                              ].join(" ")}
                            />
                            {previewOnline
                              ? t("کارشناسان آنلاین هستند", "Specialists are online")
                              : t("تیم در حال حاضر آفلاین است", "Team is currently offline")}
                          </p>
                        </div>
                        {config.enableTeamAvatars ? (
                          <div className="flex -space-x-2 rtl:space-x-reverse">
                            {avatars.map((ch) => (
                              <span
                                key={ch}
                                className="flex h-7 w-7 items-center justify-center rounded-full border border-white/40 bg-black/25 text-xs font-bold"
                              >
                                {ch}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed opacity-90">
                        {effectiveWelcomeMessage}
                      </p>
                    </div>

                    <div className="space-y-3 p-4">
                      {!previewOnline && config.enableOfflineForm ? (
                        <div className="space-y-2 text-xs">
                          <p className="font-semibold">
                            {t("فرم پیام آفلاین فعال است:", "Offline message form active:")}
                          </p>
                          <div className="h-8 rounded-lg border border-current/15 px-2.5 py-1.5 opacity-60">
                            {t("ایمیل شما...", "Your email...")}
                          </div>
                          <div className="h-14 rounded-lg border border-current/15 p-2 opacity-60">
                            {t("متن پیام...", "Your message...")}
                          </div>
                        </div>
                      ) : config.enableDeptRouting ? (
                        <div className="space-y-2">
                          <p className="text-[11px] font-semibold opacity-70">
                            {t("دپارتمان‌های فعال:", "Active departments:")}
                          </p>
                          {[
                            { e: "💼", label: t("فروش و مشاوره خرید", "Sales & Pre-Purchase") },
                            { e: "🛠️", label: t("پشتیبانی فنی و باگ", "Technical Support & Bugs") },
                            { e: "💳", label: t("امور مالی و فاکتور", "Billing & Invoices") },
                          ].map((d) => (
                            <div
                              key={d.label}
                              className={[
                                "flex items-center justify-between rounded-xl border px-3 py-2 text-xs",
                                isWidgetDark
                                  ? "border-[#202636] bg-[#171B26]"
                                  : "border-[#E2E8F0] bg-[#F8FAFC]",
                              ].join(" ")}
                            >
                              <span>
                                {d.e} {d.label}
                              </span>
                              <CheckCircle2 className="h-3.5 w-3.5 opacity-50" />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div
                          className={[
                            "rounded-2xl px-3.5 py-2.5 text-xs",
                            isWidgetDark ? "bg-[#171B26]" : "bg-[#F1F5F9]",
                          ].join(" ")}
                        >
                          {t(
                            "سلام! گفتگوی مستقیم بدون انتخاب دپارتمان فعال است.",
                            "Hello! Direct live chat without department routing is active.",
                          )}
                        </div>
                      )}
                    </div>

                    <div
                      className={[
                        "flex items-center gap-2 border-t p-3",
                        isWidgetDark
                          ? "border-[#202636] bg-[#0D1017]"
                          : "border-[#E2E8F0] bg-[#F8FAFC]",
                      ].join(" ")}
                    >
                      {config.enableAttachments ? (
                        <Paperclip className="h-4 w-4 opacity-60" />
                      ) : null}
                      <span className="flex-1 text-xs opacity-50">
                        {t("پیام خود را بنویسید...", "Write a message...")}
                      </span>
                      <span
                        style={{ backgroundColor: config.brandHex, color: headerFg }}
                        className="flex h-7 w-7 items-center justify-center rounded-lg"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </span>
                    </div>

                    {config.showBranding ? (
                      <div className="py-1.5 text-center font-mono text-[10px] opacity-50">
                        Powered by PingDesk
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {renderLauncher()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
