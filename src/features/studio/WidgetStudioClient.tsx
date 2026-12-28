"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  History,
  Loader2,
  MessageSquare,
  Moon,
  Paperclip,
  RefreshCw,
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
import { localizeApiError } from "@/lib/errors/localize-api-error";
import { getAutoContrastForeground, hexWithOpacityToRgba } from "@/lib/utils/color";
import { widgetConfigDtoSchema, type WidgetConfigDto } from "@/lib/validation/schemas";
import { DEFAULT_WIDGET_CONFIG } from "@/types/database";

interface ApiEnvelope<T> {
  readonly success?: boolean;
  readonly data?: T;
  readonly error?: { readonly code?: string; readonly message?: string };
}

interface VersionEntry {
  readonly id: string;
  readonly version_number: number;
  readonly published_at: string;
  readonly config_snapshot: WidgetConfigDto;
}

interface StudioLoadPayload {
  readonly config: {
    readonly id: string;
    readonly draft_config: WidgetConfigDto;
    readonly published_config: WidgetConfigDto | null;
    readonly published_version: number;
    readonly updated_at: string;
  } | null;
  readonly versions: readonly VersionEntry[];
}

export function WidgetStudioClient({
  workspaceId,
  workspaceSlug,
  siteId,
}: {
  readonly workspaceId: string | null;
  readonly workspaceSlug: string;
  readonly siteId: string;
}) {
  const { locale, t, pushToast } = useApp();
  const isFa = locale === "fa";

  const [config, setConfig] = useState<WidgetConfigDto>(DEFAULT_WIDGET_CONFIG);
  const [publishedVersion, setPublishedVersion] = useState<number>(0);
  const [versions, setVersions] = useState<readonly VersionEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [hostBg, setHostBg] = useState<"dark" | "light">("dark");
  const [previewOnline, setPreviewOnline] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(true);

  const loadStudio = useCallback(async () => {
    if (!workspaceId) {
      setLoading(false);
      setErrorMsg(
        t(
          "فضای کاری معتبری برای بارگذاری تنظیمات ویجت یافت نشد.",
          "No authorized workspace found for widget studio.",
        ),
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const sp = new URLSearchParams({ workspaceId, siteId });
      const res = await fetch(`/api/v1/studio?${sp.toString()}`, { cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<StudioLoadPayload>;
      if (!res.ok || !json.success || !json.data) {
        setErrorMsg(
          localizeApiError(json.error, locale, {
            fa: "بارگذاری تنظیمات ویجت از سرور ناموفق بود.",
            en: "Failed to load widget configuration.",
          }),
        );
        return;
      }

      if (json.data.config?.draft_config) {
        const parsed = widgetConfigDtoSchema.safeParse(json.data.config.draft_config);
        if (parsed.success) {
          setConfig(parsed.data);
        }
        setPublishedVersion(json.data.config.published_version ?? 0);
      }
      setVersions(json.data.versions ?? []);
    } catch {
      setErrorMsg(t("خطا در ارتباط با سرور.", "Network error loading widget studio."));
    } finally {
      setLoading(false);
    }
  }, [workspaceId, siteId, locale, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadStudio();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadStudio]);

  const validateClientConfig = (): WidgetConfigDto | null => {
    const parsed = widgetConfigDtoSchema.safeParse(config);
    if (!parsed.success) {
      const msg =
        parsed.error.issues[0]?.message ??
        t("تنظیمات ویجت نامعتبر است.", "Invalid widget configuration.");
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
      return null;
    }
    return parsed.data;
  };

  const handleSaveDraft = async (): Promise<boolean> => {
    if (!workspaceId || savingDraft || publishing) return false;
    const valid = validateClientConfig();
    if (!valid) return false;

    setSavingDraft(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/studio", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, siteId, config: valid }),
      });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<{
        published_version?: number;
      }>;
      if (!res.ok || !json.success) {
        const msg = localizeApiError(json.error, locale, {
          fa: "ذخیره پیش‌نویس در سرور ناموفق بود.",
          en: "Failed to save widget draft.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return false;
      }
      if (typeof json.data?.published_version === "number") {
        setPublishedVersion(json.data.published_version);
      }
      pushToast({
        title: t("پیش‌نویس ویجت با موفقیت در سرور ذخیره شد", "Widget draft saved"),
        variant: "success",
      });
      return true;
    } catch {
      const msg = t("خطا در ارتباط با سرور هنگام ذخیره پیش‌نویس.", "Network error saving draft.");
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
      return false;
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePublish = async () => {
    if (!workspaceId || publishing || savingDraft) return;
    const valid = validateClientConfig();
    if (!valid) return;

    setPublishing(true);
    setErrorMsg(null);
    try {
      // Persist latest draft first, then execute atomic publish RPC
      const draftRes = await fetch("/api/v1/studio", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, siteId, config: valid }),
      });
      const draftJson = (await draftRes.json().catch(() => ({}))) as ApiEnvelope<unknown>;
      if (!draftRes.ok || !draftJson.success) {
        const msg = localizeApiError(draftJson.error, locale, {
          fa: "ذخیره پیش‌نویس پیش از انتشار ناموفق بود.",
          en: "Failed to save draft before publishing.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }

      const pubRes = await fetch("/api/v1/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, siteId, action: "publish" }),
      });
      const pubJson = (await pubRes.json().catch(() => ({}))) as ApiEnvelope<{
        published_version: number;
      }>;

      if (!pubRes.ok || !pubJson.success || !pubJson.data) {
        const msg = localizeApiError(pubJson.error, locale, {
          fa: "انتشار نسخه جدید ویجت ناموفق بود.",
          en: "Failed to publish widget configuration.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }

      await loadStudio();
      pushToast({
        title: t(
          `نسخه v${pubJson.data.published_version} ویجت با موفقیت منتشر شد`,
          `Widget v${pubJson.data.published_version} published successfully`,
        ),
        variant: "success",
      });
    } catch {
      const msg = t("خطا در ارتباط با سرور هنگام انتشار.", "Network error publishing widget.");
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
    } finally {
      setPublishing(false);
    }
  };

  const handleRollback = async (versionNumber: number) => {
    if (!workspaceId || publishing || savingDraft) return;
    setPublishing(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          siteId,
          action: "rollback",
          versionNumber,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<{
        published_version: number;
      }>;
      if (!res.ok || !json.success || !json.data) {
        const msg = localizeApiError(json.error, locale, {
          fa: "بازگردانی به نسخه انتخاب‌شده ناموفق بود.",
          en: "Failed to rollback widget version.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }

      await loadStudio();
      pushToast({
        title: t(
          `بازگشت به v${versionNumber} با موفقیت به‌عنوان نسخه v${json.data.published_version} منتشر شد`,
          `Rolled back to v${versionNumber} as published v${json.data.published_version}`,
        ),
        variant: "success",
      });
    } catch {
      const msg = t(
        "خطا در ارتباط با سرور هنگام بازگردانی نسخه.",
        "Network error during rollback.",
      );
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
    } finally {
      setPublishing(false);
    }
  };

  const headerBg = hexWithOpacityToRgba(config.brandHex, config.opacity);
  const headerFg = getAutoContrastForeground(config.brandHex);
  const isWidgetDark = config.widgetTheme === "dark";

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
          <div className="mt-2 flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold">
              {t("استودیو شخصی‌سازی ویجت چت", "Chat Widget Customization Studio")}
            </h1>
            <Badge tone={publishedVersion > 0 ? "success" : "warning"}>
              {publishedVersion > 0
                ? t(`نسخه فعال v${publishedVersion}`, `Published v${publishedVersion}`)
                : t("منتشرنشده (پیش‌نویس)", "Unpublished Draft")}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {t(
              "تنظیمات در دیتابیس به‌صورت Draft ذخیره شده و با انتشار اتمیک در تاریخچه نسخه‌ها و Audit Log ثبت می‌شوند.",
              "Configurations are saved as drafts in PostgreSQL and rolled out via atomic versioned publishes.",
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            loading={savingDraft}
            disabled={loading || publishing || !workspaceId}
            leftIcon={<Save className="h-4 w-4" />}
            onClick={() => void handleSaveDraft()}
          >
            {t("ذخیره پیش‌نویس", "Save Draft")}
          </Button>
          <Button
            variant="primary"
            loading={publishing}
            disabled={loading || savingDraft || !workspaceId}
            leftIcon={<Sparkles className="h-4 w-4" />}
            onClick={() => void handlePublish()}
          >
            {t(`انتشار نسخه v${publishedVersion + 1}`, `Publish v${publishedVersion + 1}`)}
          </Button>
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-fg)]"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadStudio()}
          >
            {t("بارگذاری مجدد", "Reload")}
          </Button>
        </div>
      ) : null}

      {loading ? (
        <Card
          elevated
          className="flex items-center justify-center gap-2 py-12 text-xs text-[var(--text-muted)]"
        >
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("در حال بارگذاری تنظیمات ویجت از سرور...", "Loading widget configuration...")}
        </Card>
      ) : (
        <div className="grid gap-6 xl:grid-cols-12">
          {/* Controls Column */}
          <div className="space-y-5 xl:col-span-5">
            <Card elevated className="space-y-4 p-5">
              <h2 className="text-sm font-bold">
                {t("رنگ برند و شفافیت", "Brand Color & Opacity")}
              </h2>
              <ColorPickerPro
                hex={config.brandHex}
                opacity={config.opacity}
                onChangeHex={(brandHex) => setConfig((c) => ({ ...c, brandHex }))}
                onChangeOpacity={(opacity) => setConfig((c) => ({ ...c, opacity }))}
              />

              <div className="grid gap-4 pt-2 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    {t("تم ویجت", "Widget Theme")}
                  </p>
                  <SegmentedControl
                    value={config.widgetTheme}
                    onChange={(widgetTheme) => setConfig((c) => ({ ...c, widgetTheme }))}
                    options={[
                      {
                        value: "dark",
                        label: t("تیره", "Dark"),
                        icon: <Moon className="h-3.5 w-3.5" />,
                      },
                      {
                        value: "light",
                        label: t("روشن", "Light"),
                        icon: <Sun className="h-3.5 w-3.5" />,
                      },
                    ]}
                  />
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    {t("موقعیت در صفحه", "Position")}
                  </p>
                  <SegmentedControl
                    value={config.position}
                    onChange={(position) => setConfig((c) => ({ ...c, position }))}
                    options={[
                      { value: "end", label: t("پایین چپ/راست (End)", "End") },
                      { value: "start", label: t("سمت مقابل (Start)", "Start") },
                    ]}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  {t("مدل دکمه لانچر", "Launcher Style")}
                </p>
                <div className="grid grid-cols-5 gap-1.5">
                  {(
                    [
                      { value: "bubble", label: t("حبابی", "Bubble") },
                      { value: "squircle", label: t("مربع", "Squircle") },
                      { value: "pill", label: t("کپسولی", "Pill") },
                      { value: "card", label: t("کارت", "Card") },
                      { value: "tab", label: t("تب", "Tab") },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setConfig((c) => ({ ...c, launcherStyle: item.value }))}
                      className={[
                        "cursor-pointer rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors",
                        config.launcherStyle === item.value
                          ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]"
                          : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-muted)]",
                      ].join(" ")}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <Input
                  label={t("فاصله افقی", "Offset X")}
                  type="number"
                  min={8}
                  max={64}
                  value={String(config.offsetX)}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      offsetX: Math.max(8, Math.min(64, Number(e.target.value) || 20)),
                    }))
                  }
                />
                <Input
                  label={t("فاصله عمودی", "Offset Y")}
                  type="number"
                  min={8}
                  max={64}
                  value={String(config.offsetY)}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      offsetY: Math.max(8, Math.min(64, Number(e.target.value) || 20)),
                    }))
                  }
                />
                <Input
                  label={t("انحنا (px)", "Radius")}
                  type="number"
                  min={8}
                  max={28}
                  value={String(config.borderRadius)}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      borderRadius: Math.max(8, Math.min(28, Number(e.target.value) || 22)),
                    }))
                  }
                />
              </div>
            </Card>

            <Card elevated className="space-y-4 p-5">
              <h2 className="text-sm font-bold">{t("متن‌ها و ماژول‌ها", "Copy & Modules")}</h2>
              <Input
                label={t("عنوان هدر ویجت", "Header Title")}
                value={config.headerTitle}
                onChange={(e) => setConfig((c) => ({ ...c, headerTitle: e.target.value }))}
              />
              <Textarea
                label={t("پیام خوش‌آمدگویی", "Welcome Message")}
                rows={3}
                value={config.welcomeMessage}
                onChange={(e) => setConfig((c) => ({ ...c, welcomeMessage: e.target.value }))}
              />
              <div className="space-y-3 border-t border-[var(--border-default)] pt-3">
                <Switch
                  label={t("انتخاب دپارتمان پیش از شروع گفتگو", "Pre-Chat Department Picker")}
                  description={t(
                    "در حالت خاموش (پیشنهادی)، مشتری مستقیم پیام می‌دهد و پشتیبان در صورت نیاز گفتگو را به بخش دیگر ارجاع می‌دهد.",
                    "When off (recommended), visitors chat immediately and agents transfer departments via Warm Handoff.",
                  )}
                  checked={config.enableDeptRouting}
                  onChange={(enableDeptRouting) => setConfig((c) => ({ ...c, enableDeptRouting }))}
                />
                <Switch
                  label={t("فرم ثبت پیام آفلاین", "Offline Message Form")}
                  checked={config.enableOfflineForm}
                  onChange={(enableOfflineForm) => setConfig((c) => ({ ...c, enableOfflineForm }))}
                />
                <Switch
                  label={t("ارسال فایل پیوست", "File Attachments")}
                  checked={config.enableAttachments}
                  onChange={(enableAttachments) => setConfig((c) => ({ ...c, enableAttachments }))}
                />
                <Switch
                  label={t("نمایش آواتار تیم", "Team Avatars")}
                  checked={config.enableTeamAvatars}
                  onChange={(enableTeamAvatars) => setConfig((c) => ({ ...c, enableTeamAvatars }))}
                />
                <Switch
                  label={t("نمایش برند PingDesk", "Show PingDesk Branding")}
                  checked={config.showBranding}
                  onChange={(showBranding) => setConfig((c) => ({ ...c, showBranding }))}
                />
              </div>
            </Card>

            {/* Immutable Version History & Atomic Rollback */}
            <Card elevated className="space-y-3 p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <History className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                {t("تاریخچه نسخه‌های منتشرشده (Rollback)", "Published Version History")}
              </h2>
              {versions.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {t(
                    "هنوز هیچ نسخه‌ای منتشر نشده است. پس از کلیک روی «انتشار»، تاریخچه نسخه‌ها اینجا ثبت می‌شود.",
                    "No published versions yet. Click Publish to record version 1.",
                  )}
                </p>
              ) : (
                <div className="space-y-2">
                  {versions.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/20"
                          style={{ backgroundColor: v.config_snapshot.brandHex }}
                        />
                        <span className="font-bold">v{v.version_number}</span>
                        <span className="text-[var(--text-muted)]">
                          {new Date(v.published_at).toLocaleString(isFa ? "fa-IR" : "en-US")}
                        </span>
                      </div>
                      {v.version_number === publishedVersion ? (
                        <Badge tone="success">
                          <CheckCircle2 className="h-3 w-3" />
                          {t("فعال", "Live")}
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={publishing || savingDraft}
                          leftIcon={<RotateCcw className="h-3 w-3" />}
                          onClick={() => void handleRollback(v.version_number)}
                        >
                          {t("بازگشت", "Rollback")}
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Live Preview Column */}
          <div className="xl:col-span-7">
            <Card elevated className="sticky top-6 overflow-hidden p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {t("پیش‌نمایش زنده ویجت", "Live Widget Preview")}
                </span>
                <div className="flex items-center gap-2">
                  <SegmentedControl
                    value={hostBg}
                    onChange={setHostBg}
                    options={[
                      { value: "dark", label: t("سایت تیره", "Dark Host") },
                      { value: "light", label: t("سایت روشن", "Light Host") },
                    ]}
                  />
                  <Button size="sm" variant="secondary" onClick={() => setPreviewOnline((o) => !o)}>
                    {previewOnline ? t("آنلاین", "Online") : t("آفلاین", "Offline")}
                  </Button>
                </div>
              </div>

              <div
                className={[
                  "relative flex min-h-[640px] flex-col justify-end rounded-2xl border px-6 pt-6 transition-colors",
                  config.launcherStyle === "tab" ? "pb-0" : "pb-6",
                  hostBg === "dark"
                    ? "border-slate-800 bg-[#0B0F1A]"
                    : "border-slate-200 bg-slate-100",
                  config.position === "end" ? "items-end" : "items-start",
                ].join(" ")}
              >
                {previewOpen ? (
                  <div
                    className={[
                      "mb-3 flex h-[560px] w-full max-w-[392px] flex-col overflow-hidden border shadow-2xl",
                      isWidgetDark
                        ? "border-white/12 bg-[#0D111A] text-white"
                        : "border-slate-200 bg-white text-slate-900",
                    ].join(" ")}
                    style={{ borderRadius: `${config.borderRadius}px` }}
                  >
                    <div
                      className="relative shrink-0 overflow-hidden px-4 pt-4 pb-3.5"
                      style={{
                        background: `linear-gradient(135deg, ${headerBg} 0%, color-mix(in srgb, ${config.brandHex} 72%, #06b6d4) 100%)`,
                        color: headerFg,
                      }}
                    >
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-10 -start-10 h-36 w-36 rounded-full bg-white/20 blur-2xl"
                      />
                      <div className="relative flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/18 text-sm font-black backdrop-blur-sm">
                            P
                          </div>
                          <div>
                            <p className="text-sm font-extrabold">{config.headerTitle}</p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] opacity-90">
                              <span
                                className={[
                                  "h-1.5 w-1.5 rounded-full",
                                  previewOnline
                                    ? "bg-emerald-300 shadow-[0_0_0_3px_rgba(52,211,153,0.3)]"
                                    : "bg-amber-300",
                                ].join(" ")}
                              />
                              <span>
                                {previewOnline
                                  ? t("آنلاین • آماده پاسخ‌گویی", "Online • Ready to help")
                                  : t("آفلاین • ثبت پیام ایمیلی", "Offline • Email reply")}
                              </span>
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPreviewOpen(false)}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-black/15 text-xs hover:bg-black/30"
                        >
                          ✕
                        </button>
                      </div>
                      <div className="relative mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/18 px-3 py-1.5 text-[11px] backdrop-blur-md">
                        <span className="truncate font-semibold">
                          {config.enableDeptRouting
                            ? t("📋 انتخاب دپارتمان پیش از چت", "📋 Pre-chat department menu")
                            : t(
                                "💳 امور مالی و فاکتور • پاسخ‌گویی زنده",
                                "💳 Billing & Invoices • Live",
                              )}
                        </span>
                        <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[10px]">
                          {t("⚡ زیر ۱ دقیقه", "⚡ < 1 min")}
                        </span>
                      </div>
                    </div>

                    <div
                      className={[
                        "flex flex-1 flex-col gap-3 overflow-y-auto p-4 text-xs",
                        isWidgetDark
                          ? "bg-[radial-gradient(280px_180px_at_50%_0%,rgba(99,102,241,0.08),transparent_70%),#0B0E16]"
                          : "bg-gradient-to-b from-slate-50 to-white",
                      ].join(" ")}
                    >
                      {config.enableDeptRouting ? (
                        <div className="space-y-2.5">
                          <div
                            className={[
                              "rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed",
                              isWidgetDark
                                ? "border-white/10 bg-white/[0.03] text-slate-300"
                                : "border-slate-200 bg-white text-slate-700",
                            ].join(" ")}
                          >
                            {config.welcomeMessage}
                          </div>
                          {[
                            {
                              emoji: "💼",
                              fa: "فروش و مشاوره خرید",
                              en: "Sales & Pre-Purchase",
                              descFa: "راهنمایی خرید و انتخاب پلن مناسب",
                              descEn: "Plans, pricing & pre-purchase advice",
                              color: "#6366F1",
                            },
                            {
                              emoji: "🛠️",
                              fa: "پشتیبانی فنی و باگ",
                              en: "Technical Support",
                              descFa: "نصب اسکریپت، CSP و رفع خطا",
                              descEn: "Script install, CSP & troubleshooting",
                              color: "#0EA5E9",
                            },
                            {
                              emoji: "💳",
                              fa: "امور مالی و فاکتور",
                              en: "Billing & Invoices",
                              descFa: "صدور فاکتور رسمی و پیگیری پرداخت",
                              descEn: "Official invoices & payment tracking",
                              color: "#10B981",
                            },
                          ].map((dept) => (
                            <div
                              key={dept.en}
                              className={[
                                "flex items-center justify-between gap-2.5 rounded-2xl border p-3",
                                isWidgetDark
                                  ? "border-white/10 bg-white/[0.035]"
                                  : "border-slate-200 bg-white shadow-xs",
                              ].join(" ")}
                            >
                              <div className="flex items-center gap-2.5">
                                <span
                                  style={{ backgroundColor: `${dept.color}22` }}
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base"
                                >
                                  {dept.emoji}
                                </span>
                                <div>
                                  <p className="text-xs font-bold">{isFa ? dept.fa : dept.en}</p>
                                  <p className="mt-0.5 text-[10.5px] opacity-65">
                                    {isFa ? dept.descFa : dept.descEn}
                                  </p>
                                </div>
                              </div>
                              <span className="text-xs opacity-50">{isFa ? "←" : "→"}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <>
                          <div className="flex max-w-[88%] flex-col items-start gap-1">
                            <span className="px-1 text-[10px] opacity-60">
                              {t("تیم پشتیبانی PingDesk", "PingDesk Support")}
                            </span>
                            <div
                              className={[
                                "rounded-2xl rounded-es-sm border px-3.5 py-2.5 leading-relaxed",
                                isWidgetDark
                                  ? "border-white/8 bg-[#161C2C] text-slate-100"
                                  : "border-slate-200 bg-white text-slate-800 shadow-xs",
                              ].join(" ")}
                            >
                              {config.welcomeMessage}
                              <p className="mt-1 text-end text-[9.5px] opacity-55">
                                {t("۱۴:۰۵", "14:05")}
                              </p>
                            </div>
                          </div>

                          <div className="ms-auto flex max-w-[86%] flex-col items-end gap-1">
                            <span className="px-1 text-[10px] opacity-60">{t("شما", "You")}</span>
                            <div
                              style={{ backgroundColor: config.brandHex, color: headerFg }}
                              className="rounded-2xl rounded-ee-sm px-3.5 py-2.5 leading-relaxed shadow-md"
                            >
                              {t(
                                "سلام وقت بخیر، برای سفارش #4821 نیاز به فاکتور رسمی شرکتی دارم.",
                                "Hi! Could I get an official company invoice for order #4821?",
                              )}
                              <p className="mt-1 text-end text-[9.5px] opacity-80">
                                {t("۱۴:۰۶ ✓✓", "14:06 ✓✓")}
                              </p>
                            </div>
                          </div>

                          <div className="mx-auto rounded-full border border-emerald-500/30 bg-emerald-500/12 px-3 py-1 text-center text-[10.5px] font-bold text-emerald-400">
                            {t(
                              "⇄ گفتگو به بخش «💳 امور مالی و فاکتور» ارجاع شد",
                              "⇄ Connected to 💳 Billing & Invoices",
                            )}
                          </div>

                          <div className="flex max-w-[88%] flex-col items-start gap-1">
                            <span className="px-1 text-[10px] opacity-60">
                              {t("سعید نادری • امور مالی", "Saeed • Billing")}
                            </span>
                            <div
                              className={[
                                "rounded-2xl rounded-es-sm border px-3.5 py-2.5 leading-relaxed",
                                isWidgetDark
                                  ? "border-white/8 bg-[#161C2C] text-slate-100"
                                  : "border-slate-200 bg-white text-slate-800 shadow-xs",
                              ].join(" ")}
                            >
                              {t(
                                "سلام! فاکتور رسمی سفارش #4821 همین الان صادر و به ایمیل شما ارسال شد.",
                                "Hi! Your official invoice for order #4821 has been generated and emailed.",
                              )}
                              <p className="mt-1 text-end text-[9.5px] opacity-55">
                                {t("۱۴:۰۷", "14:07")}
                              </p>
                            </div>
                          </div>

                          <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                            {(isFa
                              ? ["📦 پیگیری سفارش", "💳 فاکتور رسمی", "🛠️ راهنمای فنی"]
                              : ["📦 Track order", "💳 Billing help", "🛠️ Tech support"]
                            ).map((chip) => (
                              <span
                                key={chip}
                                style={{
                                  borderColor: `${config.brandHex}66`,
                                  backgroundColor: `${config.brandHex}18`,
                                }}
                                className="rounded-full border px-2.5 py-1 text-[10.5px] font-semibold"
                              >
                                {chip}
                              </span>
                            ))}
                          </div>
                        </>
                      )}
                    </div>

                    {!config.enableDeptRouting ? (
                      <div
                        className={[
                          "shrink-0 border-t px-3 pt-2.5 pb-1.5",
                          isWidgetDark
                            ? "border-white/10 bg-[#0D111A]"
                            : "border-slate-200 bg-white",
                        ].join(" ")}
                      >
                        <div
                          className={[
                            "flex items-center gap-2 rounded-2xl border px-3 py-1.5",
                            isWidgetDark
                              ? "border-white/12 bg-[#141926]"
                              : "border-slate-300 bg-slate-50",
                          ].join(" ")}
                        >
                          {config.enableAttachments ? (
                            <Paperclip className="h-3.5 w-3.5 opacity-55" />
                          ) : null}
                          <span className="flex-1 text-xs opacity-55">
                            {t("پیام خود را بنویسید...", "Write a message...")}
                          </span>
                          <span
                            className="flex h-8 w-8 items-center justify-center rounded-xl shadow-sm"
                            style={{ backgroundColor: config.brandHex, color: headerFg }}
                          >
                            <Send className="h-3.5 w-3.5 rtl:-scale-x-100" />
                          </span>
                        </div>
                      </div>
                    ) : null}

                    {config.showBranding ? (
                      <p
                        className={[
                          "shrink-0 py-1.5 text-center text-[10px] opacity-55",
                          isWidgetDark ? "bg-[#0D111A]" : "bg-white",
                        ].join(" ")}
                      >
                        {t(
                          "قدرت‌گرفته از PingDesk • ارتباط رمزنگاری‌شده",
                          "Powered by PingDesk • Encrypted",
                        )}
                      </p>
                    ) : null}
                  </div>
                ) : null}
                {renderLauncher()}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
