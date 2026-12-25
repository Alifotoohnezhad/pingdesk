"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { Building2, Plus, ShieldCheck } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge, Breadcrumb, Card } from "@/components/ui/DataDisplay";
import { Input } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Overlays";

export default function WorkspacesManagementPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = use(params);
  const { pushToast } = useApp();
  const [workspaces, setWorkspaces] = useState([
    { id: "ws-1", name: "فضای کاری اصلی", slug: workspaceSlug, role: "OWNER", sitesCount: 2 },
  ]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  const createWorkspace = () => {
    if (!name.trim() || !slug.trim()) return;
    setWorkspaces((prev) => [
      ...prev,
      {
        id: `ws-${Date.now()}`,
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        role: "OWNER",
        sitesCount: 1,
      },
    ]);
    setName("");
    setSlug("");
    setOpen(false);
    pushToast({ title: "فضای کاری جدید ایجاد شد", variant: "success" });
  };

  return (
    <DashboardShell workspaceSlug={workspaceSlug}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Breadcrumb
              items={[
                { label: workspaceSlug, href: `/w/${workspaceSlug}` },
                { label: "فضاهای کاری" },
              ]}
            />
            <h1 className="mt-2 text-2xl font-extrabold">مدیریت فضاهای کاری (Workspaces)</h1>
          </div>
          <Button
            variant="primary"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setOpen(true)}
          >
            ایجاد Workspace جدید
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((ws) => (
            <Card key={ws.id} elevated className="flex flex-col justify-between gap-4 p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]">
                    <Building2 className="h-5 w-5" />
                  </span>
                  <Badge tone="primary">{ws.role}</Badge>
                </div>
                <h2 className="mt-4 text-base font-bold">{ws.name}</h2>
                <p dir="ltr" className="mt-1 font-mono text-xs text-[var(--text-muted)]">
                  /w/{ws.slug}
                </p>
              </div>
              <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-3 text-xs">
                <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--success-fg)]" />
                  {ws.sitesCount} سایت ایزوله
                </span>
                <Link
                  href={`/w/${ws.slug}`}
                  className="font-semibold text-[var(--primary-soft-fg)] hover:underline"
                >
                  ورود ←
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="ساخت فضای کاری جدید"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" onClick={createWorkspace}>
              ایجاد
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="نام فضای کاری" value={name} onChange={(e) => setName(e.target.value)} />
          <Input
            label="شناسه یکتا (Slug)"
            dir="ltr"
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
            className="font-mono"
          />
        </div>
      </Modal>
    </DashboardShell>
  );
}
