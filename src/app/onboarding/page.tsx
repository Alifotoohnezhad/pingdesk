"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Building2, CheckCircle2, Globe, Moon, Sparkles, Sun } from "lucide-react";
import { PingDeskLogo } from "@/components/brand/PingDeskLogo";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge, Card } from "@/components/ui/DataDisplay";
import { Input } from "@/components/ui/FormControls";
import { localizeApiError } from "@/lib/errors/localize-api-error";

const STARTER_DEPTS = [
  { id: "sales", emoji: "💼", nameFa: "فروش و مشاوره خرید", nameEn: "Sales & Pre-Purchase" },
  {
    id: "technical",
    emoji: "🛠️",
    nameFa: "پشتیبانی فنی و باگ",
    nameEn: "Technical Support & Bugs",
  },
  { id: "billing", emoji: "💳", nameFa: "امور مالی و فاکتور", nameEn: "Billing & Invoices" },
  { id: "courses", emoji: "🎓", nameFa: "مشاوره دوره‌ها و آموزش", nameEn: "Courses & Training" },
  { id: "general", emoji: "💬", nameFa: "پشتیبانی عمومی", nameEn: "General Support" },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const { locale, theme, dict, toggleLocale, toggleTheme, t, pushToast } = useApp();
  const [step, setStep] = useState<1 | 2>(1);
  const [workspaceName, setWorkspaceName] = useState(
    locale === "fa" ? "تیم پشتیبانی من" : "My Support Team",
  );
  const [slug, setSlug] = useState("my-team");
  const [siteName, setSiteName] = useState(locale === "fa" ? "وب‌سایت اصلی" : "Main Website");
  const [domain, setDomain] = useState("example.com");
  const [enabledDepts, setEnabledDepts] = useState<Record<string, boolean>>({
    sales: true,
    technical: true,
    billing: true,
    courses: false,
    general: true,
  });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const selectedDeptKeys = Object.entries(enabledDepts)
        .filter(([, enabled]) => enabled)
        .map(([key]) => key);

      const res = await fetch("/api/v1/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: workspaceName.trim(),
          slug: slug.trim().toLowerCase(),
          initialSiteName: siteName.trim(),
          ...(domain.trim() ? { initialDomain: domain.trim() } : {}),
          enabledDeptKeys: selectedDeptKeys,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        data?: { workspace?: { slug: string }; site?: { id: string } };
        error?: { code?: string; message?: string };
      };
      if (!res.ok || !data.success || !data.data?.workspace?.slug) {
        const msg = localizeApiError(data.error, locale, {
          fa: "ساخت فضای کاری ناموفق بود. لطفاً اطلاعات را بررسی کرده و دوباره تلاش کنید.",
          en: "Failed to create workspace. Please review your details and try again.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }

      pushToast({
        title: t(
          "فضای کاری و اولین سایت با موفقیت ساخته شد!",
          "Workspace and first site created successfully!",
        ),
        variant: "success",
      });
      router.push(`/w/${data.data.workspace.slug}`);
    } catch {
      const msg = t(
        "خطا در برقراری ارتباط با سرور هنگام ساخت فضای کاری.",
        "Network error creating workspace.",
      );
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="flex h-16 items-center justify-between border-b border-[var(--border-default)] px-6">
        <Link href="/">
          <PingDeskLogo size={32} showWordmark />
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLocale}
            aria-label={dict.common.language}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-xs font-medium text-[var(--text-secondary)]"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{locale === "fa" ? "EN" : "FA"}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? dict.common.lightMode : dict.common.darkMode}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
          <Badge tone="primary">{t(`مرحله ${step} از ۲`, `Step ${step} of 2`)}</Badge>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-12">
        <Card elevated className="p-6 sm:p-8">
          <div className="mb-6">
            <Badge tone="info" dot className="mb-3">
              <Sparkles className="h-3 w-3" />
              {t("راه‌اندازی سریع فضای کاری", "Quick Workspace Setup")}
            </Badge>
            <h1 className="text-2xl font-extrabold">
              {step === 1
                ? t("ساخت Workspace و اولین سایت", "Create Workspace & First Site")
                : t("انتخاب دپارتمان‌های فعال سایت", "Select Active Site Departments")}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
              {step === 1
                ? t(
                    "یک فضای کاری می‌تواند چندین وب‌سایت مجزا را با ایزوله‌سازی کامل مدیریت کند.",
                    "One workspace can manage multiple isolated websites with independent widgets and teams.",
                  )
                : t(
                    "دپارتمان‌هایی که تیک بزنید در ویجت نمایش داده می‌شوند؛ بعداً می‌توانید هر لحظه تغییر دهید.",
                    "Checked departments appear in your chat widget; you can toggle or customize them anytime.",
                  )}
            </p>
          </div>

          <form onSubmit={handleFinish} className="space-y-4">
            {step === 1 ? (
              <>
                <Input
                  label={t("نام فضای کاری (Workspace)", "Workspace Name")}
                  required
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  startAdornment={<Building2 className="h-4 w-4" />}
                />
                <Input
                  label={t("شناسه یکتا (URL Slug)", "Unique URL Slug")}
                  dir="ltr"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                  className="font-mono"
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label={t("نام اولین وب‌سایت", "First Website Name")}
                    required
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                  />
                  <Input
                    label={t("دامنه مجاز وب‌سایت", "Allowed Website Domain")}
                    dir="ltr"
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    placeholder="shop.example.com"
                    startAdornment={<Globe className="h-4 w-4" />}
                    className="font-mono"
                  />
                </div>
                <div className="flex justify-end pt-3">
                  <Button
                    type="button"
                    variant="primary"
                    rightIcon={<ArrowLeft className="h-4 w-4 ltr:rotate-180" />}
                    onClick={() => setStep(2)}
                  >
                    {t("مرحله بعد: دپارتمان‌ها", "Next: Departments")}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  {STARTER_DEPTS.map((d) => {
                    const active = Boolean(enabledDepts[d.id]);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() =>
                          setEnabledDepts((prev) => ({ ...prev, [d.id]: !prev[d.id] }))
                        }
                        className={[
                          "flex cursor-pointer items-center justify-between rounded-xl border p-3.5 text-start transition-all",
                          active
                            ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)]"
                            : "border-[var(--border-default)] bg-[var(--bg-subtle)] opacity-75 hover:opacity-100",
                        ].join(" ")}
                      >
                        <span className="flex items-center gap-2.5">
                          <span className="text-lg">{d.emoji}</span>
                          <span className="text-xs font-bold text-[var(--text-primary)]">
                            {locale === "fa" ? d.nameFa : d.nameEn}
                          </span>
                        </span>
                        <CheckCircle2
                          className={[
                            "h-4 w-4",
                            active ? "text-[var(--primary-border)]" : "text-[var(--text-muted)]",
                          ].join(" ")}
                        />
                      </button>
                    );
                  })}
                </div>

                {errorMsg ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs text-[var(--danger-fg)]"
                  >
                    {errorMsg}
                  </div>
                ) : null}

                <div className="flex items-center justify-between pt-4">
                  <Button type="button" variant="secondary" onClick={() => setStep(1)}>
                    {t("مرحله قبل", "Previous Step")}
                  </Button>
                  <Button type="submit" variant="primary" loading={loading}>
                    {t("ساخت فضای کاری و ورود به پنل", "Create Workspace & Enter Dashboard")}
                  </Button>
                </div>
              </>
            )}
          </form>
        </Card>
      </main>
    </div>
  );
}
