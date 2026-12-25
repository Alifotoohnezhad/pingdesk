"use client";

import React, { useState } from "react";
import { Check, Plus, Shield, Sparkles, UserPlus, Users } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Avatar, Badge, Breadcrumb, Card } from "@/components/ui/DataDisplay";
import { Input, SegmentedControl, Textarea } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Overlays";
import type { TenantRole } from "@/config/permissions";

interface DepartmentCard {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly emoji: string;
  readonly color: string;
  readonly isDefault: boolean;
  readonly isEnabled: boolean;
  readonly specialistId: string;
}

interface TeamMember {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: TenantRole;
  readonly online: boolean;
}

const EMOJI_CHOICES = ["💼", "🛠️", "💳", "🎓", "💬", "🚀", "📦", "🔒", "📱", "🎨"] as const;

const INITIAL_MEMBERS: readonly TeamMember[] = [
  { id: "m-1", name: "علی فتوحی", email: "ali@pingdesk.app", role: "OWNER", online: true },
  { id: "m-2", name: "نگار رضایی", email: "negar@pingdesk.app", role: "SUPERVISOR", online: true },
  { id: "m-3", name: "سهیل کریمی", email: "soheil@pingdesk.app", role: "AGENT", online: false },
];

const INITIAL_DEPARTMENTS: readonly DepartmentCard[] = [
  {
    id: "d-1",
    name: "فروش و مشاوره خرید",
    description: "راهنمایی برای انتخاب پلن، تخفیف‌ها و ثبت سفارش",
    emoji: "💼",
    color: "#6366F1",
    isDefault: true,
    isEnabled: true,
    specialistId: "m-1",
  },
  {
    id: "d-2",
    name: "پشتیبانی فنی و باگ",
    description: "رفع خطاهای سایت، نصب اسکریپت و مشکلات فنی",
    emoji: "🛠️",
    color: "#22D3EE",
    isDefault: true,
    isEnabled: true,
    specialistId: "m-2",
  },
  {
    id: "d-3",
    name: "امور مالی و فاکتور",
    description: "پیگیری پرداخت‌ها، استرداد وجه و صدور فاکتور",
    emoji: "💳",
    color: "#10B981",
    isDefault: true,
    isEnabled: true,
    specialistId: "m-1",
  },
  {
    id: "d-4",
    name: "مشاوره دوره‌ها و آموزش",
    description: "سوالات مربوط به سرفصل‌ها، دسترسی دوره و مدرک",
    emoji: "🎓",
    color: "#F59E0B",
    isDefault: true,
    isEnabled: false,
    specialistId: "m-3",
  },
  {
    id: "d-5",
    name: "پشتیبانی عمومی",
    description: "سایر سوالات، پیشنهادات و همکاری تجاری",
    emoji: "💬",
    color: "#A855F7",
    isDefault: true,
    isEnabled: true,
    specialistId: "m-2",
  },
];

export function TeamDepartmentsClient({
  workspaceSlug,
  siteId,
}: {
  readonly workspaceSlug: string;
  readonly siteId: string;
}) {
  const { pushToast } = useApp();
  const [tab, setTab] = useState<"departments" | "members" | "macros">("departments");
  const [departments, setDepartments] = useState<readonly DepartmentCard[]>(INITIAL_DEPARTMENTS);
  const [members, setMembers] = useState<readonly TeamMember[]>(INITIAL_MEMBERS);

  // Create custom department modal state
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newEmoji, setNewEmoji] = useState("🚀");
  const [newSpecialist, setNewSpecialist] = useState("m-1");

  // Invite teammate modal state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Exclude<TenantRole, "OWNER">>("AGENT");

  const activeCount = departments.filter((d) => d.isEnabled).length;

  const toggleDept = (id: string) => {
    setDepartments((prev) =>
      prev.map((d) => (d.id === id ? { ...d, isEnabled: !d.isEnabled } : d)),
    );
  };

  const updateSpecialist = (id: string, specialistId: string) => {
    setDepartments((prev) => prev.map((d) => (d.id === id ? { ...d, specialistId } : d)));
    pushToast({ title: "کارشناس مسئول دپارتمان به‌روزرسانی شد", variant: "success" });
  };

  const handleCreateDept = () => {
    if (!newName.trim()) return;
    setDepartments((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        name: newName.trim(),
        description: newDesc.trim() || "دپارتمان اختصاصی سایت",
        emoji: newEmoji,
        color: "#6366F1",
        isDefault: false,
        isEnabled: true,
        specialistId: newSpecialist,
      },
    ]);
    setNewName("");
    setNewDesc("");
    setDeptModalOpen(false);
    pushToast({ title: "دپارتمان جدید ساخته و فعال شد", variant: "success" });
  };

  const handleInvite = () => {
    if (!inviteEmail.trim()) return;
    setMembers((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        name: inviteEmail.split("@")[0] ?? "عضو جدید",
        email: inviteEmail.trim().toLowerCase(),
        role: inviteRole,
        online: false,
      },
    ]);
    setInviteEmail("");
    setInviteOpen(false);
    pushToast({
      title: "دعوت‌نامه ایمیلی با توکن یک‌بارمصرف ایجاد شد",
      variant: "success",
    });
  };

  return (
    <div className="space-y-6" data-site={siteId}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: workspaceSlug, href: `/w/${workspaceSlug}` },
              { label: "تیم و دپارتمان‌ها" },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">مدیریت تیم و دپارتمان‌های انتخابی</h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            دپارتمان‌های پیش‌فرض هرگز به اشتباه حذف نمی‌شوند؛ کافیست تیک آن‌ها را بزنید یا بردارید و
            کارشناس مجزا تعیین کنید.
          </p>
        </div>

        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "departments", label: `دپارتمان‌ها (${activeCount}/${departments.length})` },
            { value: "members", label: `اعضای تیم (${members.length})` },
            { value: "macros", label: "پاسخ‌های آماده" },
          ]}
        />
      </div>

      {tab === "departments" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">{activeCount} دپارتمان فعال</strong> در
              ویجت سایت نمایش داده می‌شود.
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setDeptModalOpen(true)}
            >
              ساخت دپارتمان اختصاصی
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {departments.map((dept) => (
              <div
                key={dept.id}
                style={{ boxShadow: dept.isEnabled ? "var(--shadow-card)" : undefined }}
                className={[
                  "flex flex-col justify-between gap-4 rounded-2xl border p-5 transition-all",
                  dept.isEnabled
                    ? "border-[var(--primary-soft-border)] bg-[var(--bg-surface)]"
                    : "border-[var(--border-default)] bg-[var(--bg-sidebar)] opacity-75",
                ].join(" ")}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        style={{ backgroundColor: `${dept.color}20` }}
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-xl"
                      >
                        {dept.emoji}
                      </span>
                      <div>
                        <h2 className="text-sm font-bold text-[var(--text-primary)]">
                          {dept.name}
                        </h2>
                        <Badge tone={dept.isDefault ? "neutral" : "primary"} className="mt-1">
                          {dept.isDefault ? "پیش‌فرض ایمن" : "اختصاصی"}
                        </Badge>
                      </div>
                    </div>

                    {/* Safe Toggle Checkbox */}
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={dept.isEnabled}
                      aria-label={`Toggle ${dept.name}`}
                      onClick={() => toggleDept(dept.id)}
                      className={[
                        "flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-all",
                        dept.isEnabled
                          ? "border-[var(--primary-border)] bg-[var(--primary-bg)] text-white"
                          : "border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:border-[var(--primary-border)]",
                      ].join(" ")}
                    >
                      {dept.isEnabled ? <Check className="h-4 w-4 stroke-[3]" /> : null}
                    </button>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                    {dept.description}
                  </p>
                </div>

                {/* Custom Styled Specialist Dropdown (Zero native <select>) */}
                <CustomSelect
                  label="کارشناس مسئول این بخش"
                  value={dept.specialistId}
                  onChange={(val) => updateSpecialist(dept.id, val)}
                  options={members.map((m) => ({
                    value: m.id,
                    label: m.name,
                    subtitle: m.role,
                    badge: m.online ? "آنلاین" : "آفلاین",
                  }))}
                />
              </div>
            ))}
          </div>
        </div>
      ) : tab === "members" ? (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--primary-soft-fg)]" />
              <h2 className="text-sm font-bold">اعضای تیم و سطوح دسترسی (RBAC)</h2>
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<UserPlus className="h-4 w-4" />}
              onClick={() => setInviteOpen(true)}
            >
              دعوت عضو جدید
            </Button>
          </div>

          <div className="divide-y divide-[var(--border-default)]">
            {members.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                <div className="flex items-center gap-3">
                  <Avatar name={m.name} status={m.online ? "online" : "offline"} />
                  <div>
                    <p className="text-sm font-bold">{m.name}</p>
                    <p className="font-mono text-xs text-[var(--text-muted)]">{m.email}</p>
                  </div>
                </div>
                <Badge tone={m.role === "OWNER" ? "primary" : "info"}>
                  <Shield className="h-3 w-3" />
                  {m.role}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <Card className="space-y-3 p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--primary-soft-fg)]" />
            <h2 className="text-sm font-bold">پاسخ‌های آماده (Shared & Personal Macros)</h2>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            در صندوق گفتگو کافیست کاراکتر <code className="font-mono">/</code> را تایپ کنید تا
            پاسخ‌های زیر بلافاصله درج شوند.
          </p>
          <div className="grid gap-3 md:grid-cols-3">
            {[
              { code: "/salam", title: "خوش‌آمدگویی سریع", scope: "تیمی" },
              { code: "/install", title: "راهنمای نصب اسکریپت", scope: "تیمی" },
              { code: "/resolved", title: "پایان محترمانه گفتگو", scope: "شخصی" },
            ].map((mac) => (
              <div
                key={mac.code}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[var(--primary-soft-fg)]">
                    {mac.code}
                  </span>
                  <Badge tone="neutral">{mac.scope}</Badge>
                </div>
                <p className="mt-2 text-xs font-semibold">{mac.title}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Custom Department Builder Modal */}
      <Modal
        open={deptModalOpen}
        onClose={() => setDeptModalOpen(false)}
        title="ساخت دپارتمان اختصاصی جدید"
        description="این دپارتمان در لیست چک‌باکس‌ها اضافه می‌شود و می‌توانید هر زمان آن را فعال یا غیرفعال کنید."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setDeptModalOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" onClick={handleCreateDept}>
              ایجاد و فعال‌سازی
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="نام دپارتمان"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="مثلاً: پیگیری مرسولات پستی"
          />
          <Textarea
            label="توضیح کوتاه برای مشتری"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="مثلاً: استعلام وضعیت ارسال و کد رهگیری مرسوله"
          />
          <div>
            <p className="mb-2 text-xs font-medium text-[var(--text-secondary)]">انتخاب آیکون</p>
            <div className="flex flex-wrap gap-2">
              {EMOJI_CHOICES.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setNewEmoji(em)}
                  className={[
                    "flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border text-lg",
                    newEmoji === em
                      ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)]"
                      : "border-[var(--border-default)] bg-[var(--bg-subtle)]",
                  ].join(" ")}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
          <CustomSelect
            label="کارشناس مسئول"
            value={newSpecialist}
            onChange={setNewSpecialist}
            options={members.map((m) => ({ value: m.id, label: m.name, subtitle: m.role }))}
          />
        </div>
      </Modal>

      {/* Invite Member Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="دعوت همکار به فضای کاری"
        description="دعوت‌نامه با توکن یک‌بارمصرف SHA-256 و انقضای ۷۲ ساعته ساخته می‌شود."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setInviteOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" onClick={handleInvite}>
              ارسال دعوت‌نامه
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="ایمیل همکار"
            type="email"
            dir="ltr"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="teammate@company.com"
          />
          <CustomSelect
            label="نقش کاربری (RBAC)"
            value={inviteRole}
            onChange={(v) => setInviteRole(v as Exclude<TenantRole, "OWNER">)}
            options={[
              {
                value: "ADMIN",
                label: "مدیر سایت (ADMIN)",
                subtitle: "مدیریت تیم، ویجت و تنظیمات",
              },
              {
                value: "SUPERVISOR",
                label: "سرپرست (SUPERVISOR)",
                subtitle: "نظارت SLA و تخصیص گفتگو",
              },
              {
                value: "AGENT",
                label: "پشتیبان (AGENT)",
                subtitle: "پاسخ‌گویی به گفتگوها و یادداشت داخلی",
              },
              {
                value: "VIEWER",
                label: "ناظر (VIEWER)",
                subtitle: "دسترسی فقط خواندنی به گزارش‌ها",
              },
            ]}
          />
        </div>
      </Modal>
    </div>
  );
}
