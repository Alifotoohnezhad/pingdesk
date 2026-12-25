"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { Globe, Plus, Settings2 } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge, Breadcrumb, Card } from "@/components/ui/DataDisplay";
import { Input } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Overlays";

export default function WorkspaceSitesPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = use(params);
  const { pushToast } = useApp();
  const [sites, setSites] = useState([
    {
      id: "default-site",
      name: "وب‌سایت اصلی فروشگاه",
      domain: "shopdemo.ir",
      key: "pk_live_demo_site_01",
      active: true,
    },
    {
      id: "docs-site",
      name: "پرتال مستندات فنی",
      domain: "docs.shopdemo.ir",
      key: "pk_live_docs_site_02",
      active: true,
    },
  ]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");

  const addSite = () => {
    if (!name.trim()) return;
    const id = `site-${Date.now().toString(36)}`;
    setSites((prev) => [
      ...prev,
      {
        id,
        name: name.trim(),
        domain: domain.trim() || "example.com",
        key: `pk_live_${Math.random().toString(36).slice(2, 12)}`,
        active: true,
      },
    ]);
    setName("");
    setDomain("");
    setOpen(false);
    pushToast({ title: "سایت جدید با کلید اختصاصی ایجاد شد", variant: "success" });
  };

  return (
    <DashboardShell workspaceSlug={workspaceSlug}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Breadcrumb
              items={[
                { label: workspaceSlug, href: `/w/${workspaceSlug}` },
                { label: "مدیریت سایت‌ها" },
              ]}
            />
            <h1 className="mt-2 text-2xl font-extrabold">وب‌سایت‌های متصل به این فضای کاری</h1>
          </div>
          <Button
            variant="primary"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setOpen(true)}
          >
            افزودن سایت جدید
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {sites.map((s) => (
            <Card key={s.id} elevated className="flex flex-col justify-between gap-4 p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-base font-bold">
                    <Globe className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                    {s.name}
                  </span>
                  <Badge tone={s.active ? "success" : "neutral"} dot>
                    {s.active ? "فعال" : "آرشیو"}
                  </Badge>
                </div>
                <p dir="ltr" className="mt-2 font-mono text-xs text-[var(--text-secondary)]">
                  {s.domain}
                </p>
                <p dir="ltr" className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                  Site Key: {s.key}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-[var(--border-default)] pt-3">
                <Link href={`/w/${workspaceSlug}/s/${s.id}/inbox`}>
                  <Button variant="soft" size="sm">
                    صندوق گفتگو
                  </Button>
                </Link>
                <Link href={`/w/${workspaceSlug}/s/${s.id}/studio`}>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Settings2 className="h-3.5 w-3.5" />}
                  >
                    استودیو ویجت
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="ثبت وب‌سایت جدید"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" onClick={addSite}>
              ساخت سایت
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="نام وب‌سایت" value={name} onChange={(e) => setName(e.target.value)} />
          <Input
            label="دامنه مجاز"
            dir="ltr"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="app.example.com"
            className="font-mono"
          />
        </div>
      </Modal>
    </DashboardShell>
  );
}
