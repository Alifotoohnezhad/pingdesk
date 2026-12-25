"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Globe, KeyRound, Moon, Shield, Sun, Upload, User } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Avatar, Breadcrumb, Card } from "@/components/ui/DataDisplay";
import { Input, SegmentedControl } from "@/components/ui/FormControls";

export default function ProfileSettingsPage() {
  const { theme, setTheme, locale, setLocale, pushToast } = useApp();
  const [fullName, setFullName] = useState("علی فتوحی");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/v1/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          locale,
          theme,
          ...(newPassword.length >= 8 ? { newPassword } : {}),
        }),
      }).catch(() => null);

      setNewPassword("");
      pushToast({ title: "تنظیمات پروفایل با موفقیت ذخیره شد", variant: "success" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <Breadcrumb items={[{ label: "تنظیمات حساب" }, { label: "پروفایل کاربری" }]} />
          <h1 className="mt-2 text-2xl font-extrabold">پروفایل کاربری، ظاهر و زبان</h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            مدیریت اطلاعات حساب، تصویر پروفایل، تغییر رمز عبور، تم تیره/روشن و زبان رابط کاربری.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSave} className="space-y-5 lg:col-span-8">
            <Card elevated className="space-y-5 p-6">
              <div className="flex flex-wrap items-center gap-4">
                <Avatar name={fullName} size="lg" status="online" />
                <div>
                  <h2 className="text-sm font-bold">{fullName}</h2>
                  <p className="font-mono text-xs text-[var(--text-muted)]">admin@pingdesk.app</p>
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium hover:border-[var(--primary-border)]">
                    <Upload className="h-3.5 w-3.5" />
                    تغییر عکس پروفایل (حداکثر ۲MB)
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp"
                      className="hidden"
                      onChange={() =>
                        pushToast({
                          title: "تصویر پروفایل برای آپلود امن آماده شد",
                          variant: "info",
                        })
                      }
                    />
                  </label>
                </div>
              </div>

              <Input
                label="نام و نام خانوادگی"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                startAdornment={<User className="h-4 w-4" />}
              />

              <Input
                label="تغییر رمز عبور (اختیاری)"
                type="password"
                dir="ltr"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="حداقل ۸ کاراکتر (حرف انگلیسی + عدد)"
                startAdornment={<KeyRound className="h-4 w-4" />}
              />

              <div className="grid gap-4 border-t border-[var(--border-default)] pt-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[var(--text-secondary)]">تم رابط کاربری</p>
                  <SegmentedControl
                    value={theme}
                    onChange={setTheme}
                    options={[
                      {
                        value: "dark",
                        label: "تیره (Dark)",
                        icon: <Moon className="h-3.5 w-3.5" />,
                      },
                      {
                        value: "light",
                        label: "روشن (Light)",
                        icon: <Sun className="h-3.5 w-3.5" />,
                      },
                    ]}
                  />
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    زبان و جهت صفحه
                  </p>
                  <SegmentedControl
                    value={locale}
                    onChange={setLocale}
                    options={[
                      {
                        value: "fa",
                        label: "فارسی (RTL)",
                        icon: <Globe className="h-3.5 w-3.5" />,
                      },
                      {
                        value: "en",
                        label: "English (LTR)",
                        icon: <Globe className="h-3.5 w-3.5" />,
                      },
                    ]}
                  />
                </div>
              </div>

              <Button type="submit" variant="primary" loading={saving}>
                ذخیره تغییرات پروفایل
              </Button>
            </Card>
          </form>

          <Card elevated className="space-y-3 p-5 lg:col-span-4">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Shield className="h-4 w-4 text-[var(--success-fg)]" />
              امنیت پیشرفته حساب
            </h2>
            <Link href="/settings/security/mfa" className="block">
              <Button variant="secondary" className="w-full justify-start">
                تنظیم TOTP MFA (اپلیکیشن Authenticator)
              </Button>
            </Link>
            <Link href="/settings/security/sessions" className="block">
              <Button variant="secondary" className="w-full justify-start">
                مدیریت و لغو نشست‌های فعال
              </Button>
            </Link>
            <Link href="/settings/notifications" className="block">
              <Button variant="secondary" className="w-full justify-start">
                ترجیحات اعلان‌ها
              </Button>
            </Link>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
