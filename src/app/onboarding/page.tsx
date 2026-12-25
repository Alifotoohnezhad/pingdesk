"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Building2, CheckCircle2, Globe, Sparkles } from "lucide-react";
import { PingDeskLogo } from "@/components/brand/PingDeskLogo";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge, Card } from "@/components/ui/DataDisplay";
import { Input } from "@/components/ui/FormControls";

const STARTER_DEPTS = [
  { id: "sales", emoji: "💼", name: "فروش و مشاوره خرید", defaultOn: true },
  { id: "technical", emoji: "🛠️", name: "پشتیبانی فنی و باگ", defaultOn: true },
  { id: "billing", emoji: "💳", name: "امور مالی و فاکتور", defaultOn: true },
  { id: "courses", emoji: "🎓", name: "مشاوره دوره‌ها و آموزش", defaultOn: false },
  { id: "general", emoji: "💬", name: "پشتیبانی عمومی", defaultOn: true },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const { pushToast } = useApp();
  const [step, setStep] = useState<1 | 2>(1);
  const [workspaceName, setWorkspaceName] = useState("تیم پشتیبانی من");
  const [slug, setSlug] = useState("my-team");
  const [siteName, setSiteName] = useState("وب‌سایت اصلی");
  const [domain, setDomain] = useState("example.com");
  const [enabledDepts, setEnabledDepts] = useState<Record<string, boolean>>({
    sales: true,
    technical: true,
    billing: true,
    courses: false,
    general: true,
  });
  const [loading, setLoading] = useState(false);

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/v1/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: workspaceName.trim(),
          slug: slug.trim().toLowerCase(),
          initialSiteName: siteName.trim(),
          initialDomain: domain.trim(),
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        data?: { workspace?: { slug: string }; site?: { id: string } };
      };
      if (res.ok && data.success && data.data?.workspace?.slug) {
        pushToast({ title: "فضای کاری و اولین سایت با موفقیت ساخته شد!", variant: "success" });
        router.push(`/w/${data.data.workspace.slug}`);
        return;
      }
      // If Supabase credentials aren't configured yet in local preview, navigate cleanly with transparent toast
      pushToast({
        title: "هدایت به فضای کاری",
        description:
          "برای ذخیره دائمی در دیتابیس، فایل .env.local را با کلیدهای Supabase تکمیل کنید.",
        variant: "info",
      });
      router.push(`/w/${slug.trim().toLowerCase() || "acme"}`);
    } catch {
      router.push(`/w/${slug.trim().toLowerCase() || "acme"}`);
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
        <Badge tone="primary">مرحله {step} از ۲</Badge>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-12">
        <Card elevated className="p-6 sm:p-8">
          <div className="mb-6">
            <Badge tone="info" dot className="mb-3">
              <Sparkles className="h-3 w-3" />
              راه‌اندازی سریع فضای کاری
            </Badge>
            <h1 className="text-2xl font-extrabold">
              {step === 1 ? "ساخت Workspace و اولین سایت" : "انتخاب دپارتمان‌های فعال سایت"}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
              {step === 1
                ? "یک فضای کاری می‌توانید چندین وب‌سایت مجزا را با ایزوله‌سازی کامل مدیریت کند."
                : "دپارتمان‌هایی که تیک بزنید در ویجت نمایش داده می‌شوند؛ بعداً می‌توانید هر لحظه تغییر دهید."}
            </p>
          </div>

          <form onSubmit={handleFinish} className="space-y-4">
            {step === 1 ? (
              <>
                <Input
                  label="نام فضای کاری (Workspace)"
                  required
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  startAdornment={<Building2 className="h-4 w-4" />}
                />
                <Input
                  label="شناسه یکتا (URL Slug)"
                  dir="ltr"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                  className="font-mono"
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="نام اولین وب‌سایت"
                    required
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                  />
                  <Input
                    label="دامنه مجاز وب‌سایت"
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
                    مرحله بعد: دپارتمان‌ها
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
                            {d.name}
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

                <div className="flex items-center justify-between pt-4">
                  <Button type="button" variant="secondary" onClick={() => setStep(1)}>
                    مرحله قبل
                  </Button>
                  <Button type="submit" variant="primary" loading={loading}>
                    ساخت فضای کاری و ورود به پنل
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
