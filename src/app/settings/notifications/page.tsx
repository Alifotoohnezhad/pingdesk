"use client";

import React, { useState } from "react";
import { Bell } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Breadcrumb, Card } from "@/components/ui/DataDisplay";
import { Switch } from "@/components/ui/FormControls";

export default function NotificationPreferencesPage() {
  const { pushToast } = useApp();
  const [inApp, setInApp] = useState(true);
  const [emailAlert, setEmailAlert] = useState(true);
  const [slaWarning, setSlaWarning] = useState(true);
  const [mentions, setMentions] = useState(true);

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <Breadcrumb
            items={[{ label: "تنظیمات", href: "/settings/profile" }, { label: "ترجیحات اعلان‌ها" }]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">تنظیمات اعلان‌ها</h1>
        </div>

        <Card elevated className="max-w-2xl space-y-5 p-6">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Bell className="h-4 w-4 text-[var(--primary-soft-fg)]" />
            کانال‌های دریافت هشدار
          </div>
          <Switch
            label="اعلان داخل برنامه (In-App)"
            description="نمایش پیام‌های جدید و تخصیص گفتگو در مرکز اعلان‌ها"
            checked={inApp}
            onChange={setInApp}
          />
          <Switch
            label="اعلان ایمیلی (Resend)"
            description="ارسال ایمیل زمانی که آنلاین نیستید و گفتگوی جدیدی اختصاص می‌یابد"
            checked={emailAlert}
            onChange={setEmailAlert}
          />
          <Switch
            label="هشدار نزدیک شدن به نقض SLA"
            description="اعلان فوری هنگام باقی‌ماندن کمتر از ۱۰ دقیقه به موعد SLA"
            checked={slaWarning}
            onChange={setSlaWarning}
          />
          <Switch
            label="منشن در یادداشت‌های داخلی (@mention)"
            description="اطلاع‌رسانی زمانی که همکاری شما را در یادداشت داخلی نام می‌برد"
            checked={mentions}
            onChange={setMentions}
          />

          <Button
            variant="primary"
            onClick={() => pushToast({ title: "ترجیحات اعلان‌ها ذخیره شد", variant: "success" })}
          >
            ذخیره ترجیحات
          </Button>
        </Card>
      </div>
    </DashboardShell>
  );
}
