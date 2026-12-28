"use client";

import React, { useMemo, useState } from "react";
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
  User,
  Users,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Badge, Card } from "@/components/ui/DataDisplay";
import { Input, Textarea } from "@/components/ui/FormControls";

export interface DemoMacroItem {
  readonly id: string;
  readonly shortcut: string;
  readonly titleFa: string;
  readonly titleEn: string;
  readonly category: "greeting" | "technical" | "sales" | "billing" | "general";
  readonly bodyFa: string;
  readonly bodyEn: string;
  readonly scope: "SHARED" | "PERSONAL";
  readonly ownerId: string;
  readonly usageCount: number;
}

const CATEGORY_OPTIONS = [
  { value: "greeting", fa: "خوش‌آمدگویی", en: "Greeting" },
  { value: "technical", fa: "پشتیبانی فنی", en: "Technical" },
  { value: "sales", fa: "فروش و مشاوره", en: "Sales" },
  { value: "billing", fa: "مالی و فاکتور", en: "Billing" },
  { value: "general", fa: "عمومی", en: "General" },
] as const;

const SHORTCUT_REGEX = /^\/?[a-z0-9_-]{2,32}$/i;

export function DemoMacrosView({
  isAgentView,
  currentAgentId,
  macros,
  onCreateMacro,
  onUpdateMacro,
  onDeleteMacro,
  onUseInInbox,
  onBackToInbox,
}: {
  readonly isAgentView: boolean;
  readonly currentAgentId: string;
  readonly macros: readonly DemoMacroItem[];
  readonly onCreateMacro: (macro: Omit<DemoMacroItem, "id" | "usageCount">) => void;
  readonly onUpdateMacro: (id: string, patch: Partial<DemoMacroItem>) => void;
  readonly onDeleteMacro: (id: string) => void;
  readonly onUseInInbox: (macro: DemoMacroItem) => void;
  readonly onBackToInbox: () => void;
}) {
  const { locale, t, pushToast } = useApp();
  const isFa = locale === "fa";
  const fmtNum = (n: number) => (isFa ? n.toLocaleString("fa-IR") : n.toLocaleString("en-US"));

  const [scopeFilter, setScopeFilter] = useState<"all" | "PERSONAL" | "SHARED">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [shortcut, setShortcut] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DemoMacroItem["category"]>("technical");
  const [body, setBody] = useState("");
  const [scope, setScope] = useState<"PERSONAL" | "SHARED">("PERSONAL");
  const [formError, setFormError] = useState<string | null>(null);

  const canManageShared = !isAgentView;

  const visibleMacros = useMemo(
    () =>
      macros.filter((m) => m.scope === "SHARED" || !isAgentView || m.ownerId === currentAgentId),
    [macros, isAgentView, currentAgentId],
  );

  const filteredMacros = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleMacros.filter((m) => {
      if (scopeFilter !== "all" && m.scope !== scopeFilter) return false;
      if (categoryFilter !== "all" && m.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        m.shortcut.toLowerCase().includes(q) ||
        m.titleFa.toLowerCase().includes(q) ||
        m.titleEn.toLowerCase().includes(q) ||
        m.bodyFa.toLowerCase().includes(q) ||
        m.bodyEn.toLowerCase().includes(q)
      );
    });
  }, [visibleMacros, scopeFilter, categoryFilter, searchQuery]);

  const personalCount = visibleMacros.filter((m) => m.scope === "PERSONAL").length;
  const sharedCount = visibleMacros.filter((m) => m.scope === "SHARED").length;

  const categoryLabel = (val: DemoMacroItem["category"]) => {
    const found = CATEGORY_OPTIONS.find((c) => c.value === val);
    return found ? (isFa ? found.fa : found.en) : val;
  };

  const resetForm = () => {
    setEditingId(null);
    setShortcut("");
    setTitle("");
    setCategory("technical");
    setBody("");
    setScope("PERSONAL");
    setFormError(null);
  };

  const handleStartEdit = (m: DemoMacroItem) => {
    setEditingId(m.id);
    setShortcut(m.shortcut.replace(/^\//, ""));
    setTitle(isFa ? m.titleFa : m.titleEn);
    setCategory(m.category);
    setBody(isFa ? m.bodyFa : m.bodyEn);
    setScope(canManageShared ? m.scope : "PERSONAL");
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = shortcut.trim().toLowerCase().replace(/^\/+/, "");
    if (!SHORTCUT_REGEX.test(cleaned)) {
      setFormError(
        t(
          "کد میانبر باید ۲ تا ۳۲ کاراکتر انگلیسی، عدد، خط تیره یا آندرلاین باشد (مثلاً order-id).",
          "Shortcut must be 2–32 lowercase letters, numbers, hyphens, or underscores (e.g. order-id).",
        ),
      );
      return;
    }
    if (title.trim().length < 2 || body.trim().length < 2) {
      setFormError(
        t(
          "عنوان و متن پاسخ آماده هر دو الزامی هستند.",
          "Both title and canned response text are required.",
        ),
      );
      return;
    }

    const fullShortcut = `/${cleaned}`;
    const targetScope: "PERSONAL" | "SHARED" = canManageShared ? scope : "PERSONAL";
    const duplicate = visibleMacros.find(
      (m) =>
        m.id !== editingId && m.shortcut.toLowerCase() === fullShortcut && m.scope === targetScope,
    );
    if (duplicate) {
      setFormError(
        t(
          `میانبر ${fullShortcut} قبلاً در این بخش ثبت شده است.`,
          `Shortcut ${fullShortcut} already exists in this scope.`,
        ),
      );
      return;
    }

    if (editingId) {
      onUpdateMacro(editingId, {
        shortcut: fullShortcut,
        titleFa: title.trim(),
        titleEn: title.trim(),
        category,
        bodyFa: body.trim(),
        bodyEn: body.trim(),
        scope: targetScope,
      });
      pushToast({
        title: t(`پاسخ آماده ${fullShortcut} ویرایش شد`, `Updated ${fullShortcut}`),
        variant: "success",
      });
    } else {
      onCreateMacro({
        shortcut: fullShortcut,
        titleFa: title.trim(),
        titleEn: title.trim(),
        category,
        bodyFa: body.trim(),
        bodyEn: body.trim(),
        scope: targetScope,
        ownerId: currentAgentId,
      });
      pushToast({
        title: t(
          `پاسخ آماده ${fullShortcut} ساخته شد — همین الان با / در چت قابل استفاده است!`,
          `Created ${fullShortcut} — immediately available via / in Live Inbox!`,
        ),
        variant: "success",
      });
    }
    resetForm();
  };

  const handleCopy = async (m: DemoMacroItem) => {
    try {
      await navigator.clipboard.writeText(isFa ? m.bodyFa : m.bodyEn);
      setCopiedId(m.id);
      pushToast({
        title: t(`متن ${m.shortcut} کپی شد`, `Copied ${m.shortcut}`),
        variant: "success",
      });
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      pushToast({
        title: t("امکان کپی در مرورگر وجود ندارد", "Clipboard unavailable"),
        variant: "warning",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={isAgentView ? "success" : "primary"} dot>
              {isAgentView
                ? t("ابزار بهره‌وری پشتیبان", "Agent Productivity")
                : t("کتابخانه پاسخ‌های آماده تیم", "Team & Personal Macros")}
            </Badge>
            <Badge tone="neutral">
              {t(
                `${fmtNum(visibleMacros.length)} پاسخ آماده فعال`,
                `${visibleMacros.length} active macros`,
              )}
            </Badge>
          </div>
          <h1 className="mt-2 flex items-center gap-2 text-2xl font-extrabold">
            <Sparkles className="h-5 w-5 text-[var(--primary-soft-fg)]" />
            {t("پاسخ‌های آماده (Canned Responses)", "Canned Responses & / Macros")}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {t(
              "پاسخ‌های پرتکرار خود را با میانبر «/» بسازید؛ هر پاسخی اینجا ذخیره شود بلافاصله در صندوق گفتگو با تایپ «/» در دسترس است.",
              "Create reusable quick replies with / shortcuts — every macro saved here is instantly usable via / in Live Inbox.",
            )}
          </p>
        </div>

        <Button
          variant="secondary"
          leftIcon={<Inbox className="h-4 w-4" />}
          onClick={onBackToInbox}
        >
          {t("بازگشت به صندوق گفتگو", "Back to Inbox")}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Create / Edit Form */}
        <Card elevated className="h-fit space-y-4 p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <MessageSquareText className="h-4 w-4 text-[var(--primary-soft-fg)]" />
              {editingId
                ? t("ویرایش پاسخ آماده", "Edit Canned Response")
                : t("ساخت پاسخ آماده جدید", "Create New Canned Response")}
            </h2>
            {editingId ? (
              <Button size="sm" variant="ghost" onClick={resetForm}>
                {t("انصراف", "Cancel")}
              </Button>
            ) : null}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label={t("میانبر (انگلیسی)", "Shortcut")}
                dir="ltr"
                value={shortcut}
                onChange={(e) => {
                  setShortcut(e.target.value);
                  setFormError(null);
                }}
                placeholder="order-id"
                hint={t("با / در چت فراخوانی می‌شود", "Type / in Inbox to insert")}
              />
              <CustomSelect
                label={t("دسته‌بندی", "Category")}
                value={category}
                onChange={(v) => setCategory(v as DemoMacroItem["category"])}
                options={CATEGORY_OPTIONS.map((c) => ({
                  value: c.value,
                  label: isFa ? c.fa : c.en,
                }))}
              />
            </div>

            <Input
              label={t("عنوان پاسخ آماده", "Macro Title")}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setFormError(null);
              }}
              placeholder={t("مثلاً: درخواست کد پیگیری سفارش", "e.g. Ask for Order Tracking ID")}
            />

            <Textarea
              label={t("متن کامل پاسخ", "Response Message")}
              rows={4}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                setFormError(null);
              }}
              placeholder={t(
                "سلام وقت بخیر! لطفاً شماره سفارش یا ایمیل ثبت‌شده خود را ارسال کنید تا همین الان وضعیت آن را بررسی کنم.",
                "Hi there! Please share your order ID or registered email so I can check your status right away.",
              )}
            />

            {/* Scope Selector enforcing real PingDesk RBAC */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                {t("محدوده دسترسی (RBAC)", "Visibility Scope (RBAC)")}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setScope("PERSONAL")}
                  className={[
                    "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-start text-xs font-semibold transition-all",
                    scope === "PERSONAL" || !canManageShared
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
                    if (canManageShared) setScope("SHARED");
                  }}
                  className={[
                    "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-start text-xs font-semibold transition-all",
                    !canManageShared
                      ? "cursor-not-allowed border-[var(--border-default)] bg-[var(--bg-subtle)]/60 text-[var(--text-muted)] opacity-70"
                      : scope === "SHARED"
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
                    "نقش پشتیبان (AGENT) مجوز ساخت و ویرایش پاسخ‌های شخصی (macro:manage_personal) را دارد؛ پاسخ‌های اشتراکی تیم مخصوص سرپرست و مالک است.",
                    "AGENT role has macro:manage_personal; shared team-wide macros require Supervisor/Admin/Owner.",
                  )}
                </p>
              ) : null}
            </div>

            {formError ? (
              <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger-fg)]">
                {formError}
              </div>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              leftIcon={editingId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              className="w-full"
            >
              {editingId
                ? t("ذخیره تغییرات پاسخ آماده", "Save Changes")
                : t("افزودن به لیست پاسخ‌های آماده", "Save Canned Response")}
            </Button>
          </form>
        </Card>

        {/* Macros List */}
        <div className="space-y-4 lg:col-span-7">
          <Card elevated className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    {
                      id: "all",
                      label: t(
                        `همه (${fmtNum(visibleMacros.length)})`,
                        `All (${visibleMacros.length})`,
                      ),
                    },
                    {
                      id: "PERSONAL",
                      label: t(`شخصی من (${fmtNum(personalCount)})`, `Personal (${personalCount})`),
                    },
                    {
                      id: "SHARED",
                      label: t(
                        `اشتراکی تیم (${fmtNum(sharedCount)})`,
                        `Team Shared (${sharedCount})`,
                      ),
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
                  "Search by /shortcut, title, or text...",
                )}
                className="h-10 w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] ps-9 pe-3 text-xs focus:border-[var(--primary-border)] focus:outline-none"
              />
            </div>
          </Card>

          {filteredMacros.length === 0 ? (
            <Card elevated className="p-8 text-center text-xs text-[var(--text-muted)]">
              {t(
                "پاسخ آماده‌ای مطابق فیلتر شما یافت نشد.",
                "No canned responses match your filter.",
              )}
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredMacros.map((m) => {
                const canEditThis = m.scope === "PERSONAL" || canManageShared;
                return (
                  <Card key={m.id} elevated className="space-y-3 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <code
                          dir="ltr"
                          className="rounded-lg border border-[var(--primary-soft-border)] bg-[var(--primary-soft-bg)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--primary-soft-fg)]"
                        >
                          {m.shortcut}
                        </code>
                        <h3 className="text-sm font-bold">{isFa ? m.titleFa : m.titleEn}</h3>
                        <Badge tone="neutral">{categoryLabel(m.category)}</Badge>
                        <Badge tone={m.scope === "SHARED" ? "info" : "success"}>
                          {m.scope === "SHARED"
                            ? t("اشتراکی تیم", "Team Shared")
                            : t("شخصی من", "Personal")}
                        </Badge>
                      </div>

                      <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {t(`${fmtNum(m.usageCount)} بار استفاده`, `${m.usageCount} uses`)}
                      </span>
                    </div>

                    <p className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {isFa ? m.bodyFa : m.bodyEn}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="primary"
                          leftIcon={<Inbox className="h-3.5 w-3.5" />}
                          onClick={() => onUseInInbox(m)}
                        >
                          {t("استفاده در گفتگو", "Use in Inbox")}
                        </Button>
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
                          {t("کپی متن", "Copy")}
                        </Button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {canEditThis ? (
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
                              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                              onClick={() => {
                                onDeleteMacro(m.id);
                                if (editingId === m.id) resetForm();
                                pushToast({
                                  title: t(
                                    `پاسخ آماده ${m.shortcut} حذف شد`,
                                    `Deleted ${m.shortcut}`,
                                  ),
                                  variant: "info",
                                });
                              }}
                            >
                              {t("حذف", "Delete")}
                            </Button>
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] text-[var(--text-muted)]">
                            <Lock className="h-3 w-3" />
                            {t("اشتراکی — فقط خواندنی", "Shared — Read-only")}
                          </span>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
