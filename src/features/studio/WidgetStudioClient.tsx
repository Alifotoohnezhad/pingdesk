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
  readonly timestamp: string;
  readonly snapshot: WidgetConfigDto;
}

const INITIAL_CONFIG: WidgetConfigDto = {
  brandHex: "#4F46E5",
  opacity: 100,
  widgetTheme: "dark",
  launcherStyle: "bubble",
  position: "end",
  offsetX: 20,
  offsetY: 20,
  borderRadius: 22,
  headerTitle: "پشتیبانی آنلاین سایت",
  welcomeMessage: "سلام 👋 هر سوالی دارید بپرسید؛ تیم ما در کمتر از یک دقیقه پاسخ می‌دهد.",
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
  const { pushToast } = useApp();
  const [config, setConfig] = useState<WidgetConfigDto>(INITIAL_CONFIG);
  const [hostBg, setHostBg] = useState<"dark" | "light">("dark");
  const [previewOnline, setPreviewOnline] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [versions, setVersions] = useState<readonly VersionEntry[]>([
    { version: 1, timestamp: "امروز ۱۲:۰۰", snapshot: INITIAL_CONFIG },
  ]);

  const headerBg = hexWithOpacityToRgba(config.brandHex, config.opacity);
  const headerFg = getAutoContrastForeground(config.brandHex);
  const isWidgetDark = config.widgetTheme === "dark";

  const handlePublish = () => {
    const nextVersion = (versions[0]?.version ?? 0) + 1;
    setVersions((prev) => [
      {
        version: nextVersion,
        timestamp: new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }),
        snapshot: { ...config },
      },
      ...prev,
    ]);
    pushToast({
      title: `نسخه v${nextVersion} ویجت با موفقیت منتشر شد`,
      description: "تغییرات روی تمام سایت‌های مجاز اعمال می‌شود.",
      variant: "success",
    });
  };

  const handleRollback = (v: VersionEntry) => {
    setConfig({ ...v.snapshot });
    pushToast({
      title: `بازگشت به نسخه v${v.version}`,
      description: "تنظیمات بارگذاری شد. برای اعمال عمومی دکمه انتشار را بزنید.",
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
            <span>گفتگوی آنلاین</span>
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
              <p className="text-xs font-bold">نیاز به راهنمایی دارید؟</p>
              <p className="text-[10px] opacity-85">پاسخ‌گویی آنلاین در کمتر از ۱ دقیقه</p>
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
            <span>پشتیبانی</span>
          </button>
        );
    }
  };

  return (
    <div className="space-y-6" data-site={siteId}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: workspaceSlug, href: `/w/${workspaceSlug}` },
              { label: "استودیو ویجت" },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">استودیو شخصی‌سازی ویجت چت</h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            رنگ برند، مدل دکمه لانچر و ماژول‌های فعال ویجت را تنظیم کنید و پیش از انتشار به صورت
            زنده ببینید.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            leftIcon={<Save className="h-4 w-4" />}
            onClick={() => pushToast({ title: "پیش‌نویس ذخیره شد", variant: "info" })}
          >
            ذخیره پیش‌نویس
          </Button>
          <Button
            variant="primary"
            leftIcon={<Sparkles className="h-4 w-4" />}
            onClick={handlePublish}
          >
            انتشار نسخه v{(versions[0]?.version ?? 0) + 1}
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
            <h2 className="text-sm font-bold">ظاهر، مدل دکمه و موقعیت</h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-xs text-[var(--text-secondary)]">تم پنجره ویجت</p>
                <SegmentedControl
                  size="sm"
                  value={config.widgetTheme}
                  onChange={(widgetTheme) => setConfig((c) => ({ ...c, widgetTheme }))}
                  options={[
                    { value: "dark", label: "تیره" },
                    { value: "light", label: "روشن" },
                  ]}
                />
              </div>
              <div>
                <p className="mb-1.5 text-xs text-[var(--text-secondary)]">گوشه صفحه</p>
                <SegmentedControl
                  size="sm"
                  value={config.position}
                  onChange={(position) => setConfig((c) => ({ ...c, position }))}
                  options={[
                    { value: "end", label: "انتها" },
                    { value: "start", label: "ابتدا" },
                  ]}
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs text-[var(--text-secondary)]">مدل دکمه لانچر (۵ استایل)</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {(
                  [
                    { v: "bubble", label: "دایره‌ای" },
                    { v: "squircle", label: "مربعی" },
                    { v: "pill", label: "کپسولی" },
                    { v: "card", label: "کارتی" },
                    { v: "tab", label: "لبه‌ای" },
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
              label="عنوان هدر ویجت"
              value={config.headerTitle}
              onChange={(e) => setConfig((c) => ({ ...c, headerTitle: e.target.value }))}
            />
            <Textarea
              label="پیام خوش‌آمدگویی"
              value={config.welcomeMessage}
              onChange={(e) => setConfig((c) => ({ ...c, welcomeMessage: e.target.value }))}
            />
          </Card>

          {/* 5 Modular ON/OFF Feature Toggles */}
          <Card className="space-y-4 p-4">
            <h2 className="text-sm font-bold">ماژول‌های قابل فعال/غیرفعال‌سازی</h2>
            <Switch
              label="مسیریابی دپارتمان‌ها"
              description="مشتری پیش از شروع چت، بخش مرتبط (فروش، فنی و...) را انتخاب کند"
              checked={config.enableDeptRouting}
              onChange={(enableDeptRouting) => setConfig((c) => ({ ...c, enableDeptRouting }))}
            />
            <Switch
              label="فرم پیام آفلاین"
              description="در ساعات غیرکاری فرم ثبت ایمیل و پیام نمایش داده شود"
              checked={config.enableOfflineForm}
              onChange={(enableOfflineForm) => setConfig((c) => ({ ...c, enableOfflineForm }))}
            />
            <Switch
              label="ارسال فایل و پیوست"
              description="امکان آپلود امن عکس و PDF با بررسی Magic Bytes"
              checked={config.enableAttachments}
              onChange={(enableAttachments) => setConfig((c) => ({ ...c, enableAttachments }))}
            />
            <Switch
              label="نمایش آواتار تیم پشتیبانی"
              description="آواتار کارشناسان آنلاین در هدر ویجت نمایش داده شود"
              checked={config.enableTeamAvatars}
              onChange={(enableTeamAvatars) => setConfig((c) => ({ ...c, enableTeamAvatars }))}
            />
            <Switch
              label="نمایش برندینگ Powered by PingDesk"
              description="در پلن‌های پیشرفته قابل غیرفعال‌سازی است"
              checked={config.showBranding}
              onChange={(showBranding) => setConfig((c) => ({ ...c, showBranding }))}
            />
          </Card>

          {/* Version History & Rollback */}
          <Card className="space-y-3 p-4">
            <div className="flex items-center gap-2 text-sm font-bold">
              <History className="h-4 w-4 text-[var(--primary-soft-fg)]" />
              <span>تاریخچه نسخه‌ها و بازگشت (Rollback)</span>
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
                    <span className="text-[var(--text-muted)]">{v.timestamp}</span>
                    {i === 0 ? <Badge tone="success">منتشرشده</Badge> : null}
                  </div>
                  {i > 0 ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<RotateCcw className="h-3 w-3" />}
                      onClick={() => handleRollback(v)}
                    >
                      بازگشت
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
            {/* Simulated Browser Toolbar */}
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
                  حالت تیم: {previewOnline ? "آنلاین 🟢" : "آفلاین 🟠"}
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
                  {hostBg === "dark" ? "سایت روشن" : "سایت تیره"}
                </button>
              </div>
            </div>

            {/* Simulated Customer Website Canvas */}
            <div
              className={[
                "relative flex min-h-[620px] flex-col justify-between p-6 transition-colors",
                hostBg === "dark" ? "bg-[#0B0E17] text-slate-200" : "bg-[#F8FAFC] text-slate-800",
              ].join(" ")}
            >
              {/* Mock Host Site Skeleton */}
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

              {/* Embedded Widget Live Preview */}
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
                          <p className="text-sm font-bold">{config.headerTitle}</p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] opacity-90">
                            <span
                              className={[
                                "h-2 w-2 rounded-full",
                                previewOnline ? "bg-emerald-300" : "bg-amber-300",
                              ].join(" ")}
                            />
                            {previewOnline
                              ? "کارشناسان آنلاین هستند"
                              : "تیم در حال حاضر آفلاین است"}
                          </p>
                        </div>
                        {config.enableTeamAvatars ? (
                          <div className="flex -space-x-2 rtl:space-x-reverse">
                            {["ع", "ن"].map((ch) => (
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
                        {config.welcomeMessage}
                      </p>
                    </div>

                    <div className="space-y-3 p-4">
                      {!previewOnline && config.enableOfflineForm ? (
                        <div className="space-y-2 text-xs">
                          <p className="font-semibold">فرم پیام آفلاین فعال است:</p>
                          <div className="h-8 rounded-lg border border-current/15 px-2.5 py-1.5 opacity-60">
                            ایمیل شما...
                          </div>
                          <div className="h-14 rounded-lg border border-current/15 p-2 opacity-60">
                            متن پیام...
                          </div>
                        </div>
                      ) : config.enableDeptRouting ? (
                        <div className="space-y-2">
                          <p className="text-[11px] font-semibold opacity-70">دپارتمان‌های فعال:</p>
                          {[
                            { e: "💼", t: "فروش و مشاوره خرید" },
                            { e: "🛠️", t: "پشتیبانی فنی و باگ" },
                            { e: "💳", t: "امور مالی و فاکتور" },
                          ].map((d) => (
                            <div
                              key={d.t}
                              className={[
                                "flex items-center justify-between rounded-xl border px-3 py-2 text-xs",
                                isWidgetDark
                                  ? "border-[#202636] bg-[#171B26]"
                                  : "border-[#E2E8F0] bg-[#F8FAFC]",
                              ].join(" ")}
                            >
                              <span>
                                {d.e} {d.t}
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
                          سلام! گفتگوی مستقیم بدون انتخاب دپارتمان فعال است.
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
                      <span className="flex-1 text-xs opacity-50">پیام خود را بنویسید...</span>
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
