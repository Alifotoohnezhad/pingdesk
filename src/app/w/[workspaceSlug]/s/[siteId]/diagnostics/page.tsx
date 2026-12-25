"use client";

import React, { use, useState } from "react";
import { Check, CheckCircle2, Copy, Globe, Plus, ShieldCheck, Terminal } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge, Breadcrumb, Card } from "@/components/ui/DataDisplay";
import { Input } from "@/components/ui/FormControls";

export default function SiteDiagnosticsPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string; siteId: string }>;
}) {
  const { workspaceSlug, siteId } = use(params);
  const { pushToast } = useApp();
  const siteKey = "pk_live_demo_site_01";
  const [domains, setDomains] = useState<readonly string[]>(["shopdemo.ir", "app.shopdemo.ir"]);
  const [newDomain, setNewDomain] = useState("");
  const [copied, setCopied] = useState(false);

  const scriptTag = `<script src="https://your-pingdesk-domain.com/widget.js" data-site="${siteKey}" async></script>`;

  const addDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned =
      newDomain
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .split("/")[0] ?? "";
    if (!cleaned || domains.includes(cleaned)) return;
    setDomains((prev) => [...prev, cleaned]);
    setNewDomain("");
    pushToast({ title: `دامنه ${cleaned} به لیست مجاز اضافه شد`, variant: "success" });
  };

  return (
    <DashboardShell workspaceSlug={workspaceSlug} siteId={siteId}>
      <div className="space-y-6">
        <div>
          <Breadcrumb
            items={[
              { label: workspaceSlug, href: `/w/${workspaceSlug}` },
              { label: "عیب‌یابی نصب ویجت" },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">وضعیت نصب و دامنه‌های مجاز ویجت</h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            تنها دامنه‌هایی که اینجا ثبت شوند اجازه بارگذاری ویجت و ارسال پیام به این سایت را دارند.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card elevated className="space-y-4 p-5 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Terminal className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                اسکریپت اختصاصی سایت
              </h2>
              <Badge tone="success" dot>
                widget.js آماده (<span className="font-mono">&lt;3KB</span>)
              </Badge>
            </div>

            <pre
              dir="ltr"
              className="overflow-x-auto rounded-xl border border-[var(--border-strong)] bg-[#0A0D14] p-4 font-mono text-xs text-slate-200"
            >
              <code>{scriptTag}</code>
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-[var(--text-muted)]">
                Site Key: {siteKey}
              </span>
              <Button
                variant="primary"
                size="sm"
                leftIcon={
                  copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />
                }
                onClick={async () => {
                  await navigator.clipboard.writeText(scriptTag).catch(() => {});
                  setCopied(true);
                  pushToast({ title: "کد نصب کپی شد", variant: "success" });
                  window.setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? "کپی شد" : "کپی اسکریپت"}
              </Button>
            </div>

            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              {[
                "هدر CSP frame-ancestors اختصاصی فعال است",
                "محدودیت Origin و Referer در API بررسی می‌شود",
                "هیچ Cookie شخص ثالثی ساخته نمی‌شود",
                "بارگذاری کاملاً Async بدون افت سرعت LCP",
              ].map((check) => (
                <div
                  key={check}
                  className="flex items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success-fg)]" />
                  <span>{check}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card elevated className="space-y-4 p-5 lg:col-span-5">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <ShieldCheck className="h-4 w-4 text-[var(--success-fg)]" />
              دامنه‌های مجاز (Allowed Domains)
            </h2>

            <form onSubmit={addDomain} className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label="افزودن دامنه جدید"
                  dir="ltr"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  placeholder="example.com"
                  className="font-mono text-xs"
                />
              </div>
              <Button type="submit" variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
                افزودن
              </Button>
            </form>

            <div className="space-y-2">
              {domains.map((dom) => (
                <div
                  key={dom}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs"
                >
                  <span dir="ltr" className="flex items-center gap-2 font-mono">
                    <Globe className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
                    {dom}
                  </span>
                  <Badge tone="success">مجاز</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
