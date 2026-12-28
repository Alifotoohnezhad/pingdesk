"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Edit3,
  Inbox,
  Lock,
  MessageSquareText,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  User,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Badge, Breadcrumb, Card } from "@/components/ui/DataDisplay";
import { Input, Textarea } from "@/components/ui/FormControls";
import { localizeApiError } from "@/lib/errors/localize-api-error";

interface MacroItem {
  readonly id: string;
  readonly shortcut: string;
  readonly title: string;
  readonly category: string;
  readonly body: string;
  readonly isShared: boolean;
  readonly ownerUserId: string | null;
  readonly isOwnedByMe: boolean;
  readonly canEdit: boolean;
  readonly updatedAt: string;
}

interface MacrosApiResponse {
  readonly success?: boolean;
  readonly data?: {
    readonly currentRole: string;
    readonly canManagePersonal: boolean;
    readonly canManageShared: boolean;
    readonly macros: readonly MacroItem[];
  };
  readonly error?: { readonly code?: string; readonly message?: string };
}

const CATEGORY_OPTIONS = [
  { value: "greeting", fa: "خوش‌آمدگویی", en: "Greeting" },
  { value: "technical", fa: "پشتیبانی فنی", en: "Technical" },
  { value: "sales", fa: "فروش و مشاوره", en: "Sales" },
  { value: "billing", fa: "مالی و فاکتور", en: "Billing" },
  { value: "general", fa: "عمومی", en: "General" },
] as const;

const SHORTCUT_REGEX = /^\/?[a-z0-9_-]{2,32}$/i;

export function MacrosManagerClient({
  workspaceSlug,
  workspaceId,
  siteId,
}: {
  readonly workspaceSlug: string;
  readonly workspaceId: string | null;
  readonly siteId: string;
}) {
  const { locale, t, pushToast } = useApp();
  const isFa = locale === "fa";

  const [loading, setLoading] = useState(Boolean(workspaceId));
  const [errorMessage, setErrorMessage] = useState<string | null>(
    workspaceId
      ? null
      : t(
          "دسترسی به فضای کاری فعال یافت نشد. لطفاً با حساب مجاز وارد شوید.",
          "Active workspace access not found. Please sign in with an authorized account.",
        ),
  );
  const [macros, setMacros] = useState<readonly MacroItem[]>([]);
  const [canManagePersonal, setCanManagePersonal] = useState(false);
  const [canManageShared, setCanManageShared] = useState(false);

  const [scopeFilter, setScopeFilter] = useState<"all" | "personal" | "shared">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Create / Edit Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [shortcut, setShortcut] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("technical");
  const [body, setBody] = useState("");
  const [isShared, setIsShared] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    const run = async () => {
      try {
        const res = await fetch(
          `/api/v1/macros?workspaceId=${encodeURIComponent(workspaceId)}&siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store" },
        );
        const json = (await res.json().catch(() => null)) as MacrosApiResponse | null;
        if (cancelled) return;
        if (!res.ok || !json?.success || !json.data) {
          setErrorMessage(
            localizeApiError(json?.error, locale, {
              fa: "خطا در بارگذاری پاسخ‌های آماده.",
              en: "Failed to load canned responses.",
            }),
          );
          return;
        }
        setErrorMessage(null);
        setMacros(json.data.macros);
        setCanManagePersonal(json.data.canManagePersonal);
        setCanManageShared(json.data.canManageShared);
      } catch {
        if (!cancelled) {
          setErrorMessage(t("ارتباط با سرور برقرار نشد.", "Network error while loading macros."));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [workspaceId, siteId, locale, t]);

  const categoryLabel = (val: string) => {
    const found = CATEGORY_OPTIONS.find((c) => c.value === val);
    return found ? (isFa ? found.fa : found.en) : val;
  };

  const resetForm = () => {
    setEditingId(null);
    setShortcut("");
    setTitle("");
    setCategory("technical");
    setBody("");
    setIsShared(false);
  };

  const handleStartEdit = (m: MacroItem) => {
    setEditingId(m.id);
    setShortcut(m.shortcut.replace(/^\//, ""));
    setTitle(m.title);
    setCategory(m.category);
    setBody(m.body);
    setIsShared(m.isShared);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId) return;
    const cleanedShortcut = shortcut.trim().toLowerCase().replace(/^\/+/, "");
    if (!SHORTCUT_REGEX.test(cleanedShortcut)) {
      pushToast({
        title: t(
          "کد میانبر باید ۲ تا ۳۲ کاراکتر انگلیسی، عدد، خط تیره یا آندرلاین باشد (مثلاً welcome)",
          "Shortcut must be 2–32 letters, numbers, hyphens, or underscores (e.g. welcome)",
        ),
        variant: "warning",
      });
      return;
    }
    if (title.trim().length < 2 || body.trim().length < 1) {
      pushToast({
        title: t("عنوان و متن پاسخ آماده الزامی هستند.", "Title and reply body are required."),
        variant: "warning",
      });
      return;
    }

    setSaving(true);
    try {
      const payload = editingId
        ? {
            workspaceId,
            siteId,
            macroId: editingId,
            shortcut: `/${cleanedShortcut}`,
            title: title.trim(),
            category,
            body: body.trim(),
            isShared: canManageShared ? isShared : false,
          }
        : {
            workspaceId,
            siteId,
            shortcut: `/${cleanedShortcut}`,
            title: title.trim(),
            category,
            body: body.trim(),
            isShared: canManageShared ? isShared : false,
          };

      const res = await fetch("/api/v1/macros", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: MacroItem;
        error?: { code?: string; message?: string };
      } | null;

      if (!res.ok || !json?.success || !json.data) {
        pushToast({
          title: localizeApiError(json?.error, locale, {
            fa: "ذخیره پاسخ آماده ناموفق بود.",
            en: "Failed to save canned response.",
          }),
          variant: "danger",
        });
        return;
      }

      const saved = json.data;
      setMacros((prev) =>
        editingId ? prev.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...prev],
      );
      pushToast({
        title: editingId
          ? t("پاسخ آماده به‌روزرسانی شد", "Canned response updated")
          : t(`پاسخ آماده ${saved.shortcut} ایجاد شد`, `Canned response ${saved.shortcut} created`),
        variant: "success",
      });
      resetForm();
    } catch {
      pushToast({
        title: t("خطا در ارتباط با سرور", "Network error"),
        variant: "danger",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (macroId: string) => {
    if (!workspaceId) return;
    setDeletingId(macroId);
    try {
      const res = await fetch("/api/v1/macros", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, siteId, macroId }),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        error?: { code?: string; message?: string };
      } | null;

      if (!res.ok || !json?.success) {
        pushToast({
          title: localizeApiError(json?.error, locale, {
            fa: "حذف پاسخ آماده ناموفق بود.",
            en: "Failed to delete canned response.",
          }),
          variant: "danger",
        });
        return;
      }

      setMacros((prev) => prev.filter((item) => item.id !== macroId));
      if (editingId === macroId) resetForm();
      pushToast({
        title: t("پاسخ آماده حذف شد", "Canned response deleted"),
        variant: "success",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopy = async (m: MacroItem) => {
    try {
      await navigator.clipboard.writeText(m.body);
      setCopiedId(m.id);
      pushToast({
        title: t(`متن ${m.shortcut} کپی شد`, `Copied ${m.shortcut}`),
        variant: "success",
      });
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      pushToast({
        title: t("امکان کپی در کلیپ‌بورد وجود ندارد", "Clipboard unavailable"),
        variant: "warning",
      });
    }
  };

  const filteredMacros = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return macros.filter((m) => {
      if (scopeFilter === "personal" && m.isShared) return false;
      if (scopeFilter === "shared" && !m.isShared) return false;
      if (categoryFilter !== "all" && m.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        m.shortcut.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q) ||
        m.body.toLowerCase().includes(q)
      );
    });
  }, [macros, scopeFilter, categoryFilter, searchQuery]);

  const personalCount = macros.filter((m) => !m.isShared).length;
  const sharedCount = macros.filter((m) => m.isShared).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: workspaceSlug, href: `/w/${workspaceSlug}` },
              { label: t("پاسخ‌های آماده (Macros)", "Canned Responses (Macros)") },
            ]}
          />
          <h1 className="mt-2 flex items-center gap-2 text-2xl font-extrabold">
            <Sparkles className="h-5 w-5 text-[var(--primary-soft-fg)]" />
            {t("مدیریت پاسخ‌های آماده پشتیبان", "Canned Responses & Quick Macros")}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {t(
              "پاسخ‌های پرتکرار خود را با میانبر «/» بسازید تا در صندوق گفتگو تنها با یک کلیک ارسال شوند.",
              "Create reusable quick replies triggered via / shortcuts directly inside the Live Inbox.",
            )}
          </p>
        </div>

        <Link href={`/w/${workspaceSlug}/s/${siteId}/inbox`}>
          <Button variant="secondary" leftIcon={<Inbox className="h-4 w-4" />}>
            {t("بازگشت به صندوق گفتگو", "Open Live Inbox")}
          </Button>
        </Link>
      </div>

      {errorMessage ? (
        <Card
          elevated
          className="border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-xs text-[var(--danger-fg)]"
        >
          {errorMessage}
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Create / Edit Form */}
        {canManagePersonal ? (
          <Card elevated className="h-fit space-y-4 p-6 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <MessageSquareText className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                {editingId
                  ? t("ویرایش پاسخ آماده", "Edit Canned Response")
                  : t("ساخت پاسخ آماده جدید", "New Canned Response")}
              </h2>
              {editingId ? (
                <Button size="sm" variant="ghost" onClick={resetForm}>
                  {t("انصراف", "Cancel")}
                </Button>
              ) : null}
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label={t("میانبر (انگلیسی بدون فاصله)", "Shortcut (lowercase)")}
                  dir="ltr"
                  value={shortcut}
                  onChange={(e) => setShortcut(e.target.value)}
                  placeholder="welcome"
                  hint={t("در چت با / فراخوانی می‌شود", "Triggered with / in chat")}
                />
                <CustomSelect
                  label={t("دسته‌بندی", "Category")}
                  value={category}
                  onChange={setCategory}
                  options={CATEGORY_OPTIONS.map((c) => ({
                    value: c.value,
                    label: isFa ? c.fa : c.en,
                  }))}
                />
              </div>

              <Input
                label={t("عنوان پاسخ آماده", "Title")}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t("مثلاً: راهنمای ارسال شماره سفارش", "e.g. Request Order Number")}
              />

              <Textarea
                label={t("متن کامل پاسخ", "Response Text")}
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={t(
                  "سلام وقت بخیر! لطفاً شماره سفارش خود را ارسال کنید تا همین الان بررسی کنم.",
                  "Hi there! Please share your order ID so I can check it right away.",
                )}
              />

              {/* Scope Selector (RBAC-enforced) */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  {t("سطح دسترسی این پاسخ", "Visibility Scope")}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsShared(false)}
                    className={[
                      "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-start text-xs font-semibold transition-all",
                      !isShared
                        ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]"
                        : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]",
                    ].join(" ")}
                  >
                    <User className="h-3.5 w-3.5 shrink-0" />
                    <span>{t("شخصی من", "Personal")}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!canManageShared}
                    onClick={() => {
                      if (canManageShared) setIsShared(true);
                    }}
                    className={[
                      "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-start text-xs font-semibold transition-all",
                      !canManageShared
                        ? "cursor-not-allowed border-[var(--border-default)] bg-[var(--bg-subtle)]/60 text-[var(--text-muted)] opacity-70"
                        : isShared
                          ? "cursor-pointer border-[var(--primary-border)] bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]"
                          : "cursor-pointer border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]",
                    ].join(" ")}
                  >
                    {canManageShared ? (
                      <Users className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{t("اشتراکی کل تیم", "Team Shared")}</span>
                  </button>
                </div>
                {!canManageShared ? (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {t(
                      "پشتیبان‌ها پاسخ‌های شخصی خود را می‌سازند؛ پاسخ‌های اشتراکی کل تیم توسط سرپرست یا مدیر سایت منتشر می‌شود.",
                      "Agents manage personal macros; team-wide shared macros are published by Supervisors or Admins.",
                    )}
                  </p>
                ) : null}
              </div>

              <Button
                type="submit"
                variant="primary"
                loading={saving}
                leftIcon={editingId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                className="w-full"
              >
                {editingId
                  ? t("ذخیره تغییرات پاسخ آماده", "Save Macro Changes")
                  : t("افزودن پاسخ آماده", "Create Canned Response")}
              </Button>
            </form>
          </Card>
        ) : null}

        {/* Right: List + Search + Filters */}
        <div className={canManagePersonal ? "space-y-4 lg:col-span-7" : "space-y-4 lg:col-span-12"}>
          <Card elevated className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "all", label: t(`همه (${macros.length})`, `All (${macros.length})`) },
                    {
                      id: "personal",
                      label: t(`شخصی من (${personalCount})`, `Personal (${personalCount})`),
                    },
                    {
                      id: "shared",
                      label: t(`اشتراکی تیم (${sharedCount})`, `Team Shared (${sharedCount})`),
                    },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setScopeFilter(pill.id)}
                    className={[
                      "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition-all",
                      scopeFilter === pill.id
                        ? "bg-[var(--primary-bg)] text-white"
                        : "border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]",
                    ].join(" ")}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              <div className="w-full sm:w-44">
                <CustomSelect
                  value={categoryFilter}
                  onChange={setCategoryFilter}
                  options={[
                    { value: "all", label: t("همه دسته‌ها", "All Categories") },
                    ...CATEGORY_OPTIONS.map((c) => ({
                      value: c.value,
                      label: isFa ? c.fa : c.en,
                    })),
                  ]}
                />
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(
                  "جستجو در میانبر (/welcome)، عنوان یا متن پاسخ...",
                  "Search by /shortcut, title, or reply body...",
                )}
                className="h-10 w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] ps-9 pe-3 text-xs focus:border-[var(--primary-border)] focus:outline-none"
              />
            </div>
          </Card>

          {loading ? (
            <Card elevated className="p-8 text-center text-xs text-[var(--text-muted)]">
              {t("در حال بارگذاری پاسخ‌های آماده...", "Loading canned responses...")}
            </Card>
          ) : filteredMacros.length === 0 ? (
            <Card elevated className="p-8 text-center text-xs text-[var(--text-muted)]">
              {t(
                "هنوز پاسخ آماده‌ای در این فیلتر ثبت نشده است. اولین پاسخ آماده خود را از فرم کنار صفحه بسازید.",
                "No canned responses match this filter yet. Create your first one from the panel beside.",
              )}
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredMacros.map((m) => (
                <Card key={m.id} elevated className="space-y-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <code
                        dir="ltr"
                        className="rounded-lg border border-[var(--primary-soft-border)] bg-[var(--primary-soft-bg)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--primary-soft-fg)]"
                      >
                        {m.shortcut}
                      </code>
                      <h3 className="text-sm font-bold">{m.title}</h3>
                      <Badge tone="neutral">{categoryLabel(m.category)}</Badge>
                      <Badge tone={m.isShared ? "info" : "success"}>
                        {m.isShared ? t("اشتراکی تیم", "Team Shared") : t("شخصی من", "Personal")}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={
                          copiedId === m.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )
                        }
                        onClick={() => void handleCopy(m)}
                      >
                        {t("کپی", "Copy")}
                      </Button>

                      {m.canEdit ? (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                            onClick={() => handleStartEdit(m)}
                          >
                            {t("ویرایش", "Edit")}
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            loading={deletingId === m.id}
                            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                            onClick={() => void handleDelete(m.id)}
                          >
                            {t("حذف", "Delete")}
                          </Button>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] text-[var(--text-muted)]">
                          <Lock className="h-3 w-3" />
                          {t("فقط خواندنی", "Read-only")}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {m.body}
                  </p>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
