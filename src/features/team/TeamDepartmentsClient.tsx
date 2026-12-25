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
  readonly nameFa: string;
  readonly nameEn: string;
  readonly descFa: string;
  readonly descEn: string;
  readonly emoji: string;
  readonly color: string;
  readonly isDefault: boolean;
  readonly isEnabled: boolean;
  readonly specialistId: string;
}

interface TeamMember {
  readonly id: string;
  readonly nameFa: string;
  readonly nameEn: string;
  readonly email: string;
  readonly role: TenantRole;
  readonly online: boolean;
}

const EMOJI_CHOICES = ["💼", "🛠️", "💳", "🎓", "💬", "🚀", "📦", "🔒", "📱", "🎨"] as const;

const INITIAL_MEMBERS: readonly TeamMember[] = [
  {
    id: "m-1",
    nameFa: "علی فتوحی",
    nameEn: "Ali Fotoohi",
    email: "ali@pingdesk.app",
    role: "OWNER",
    online: true,
  },
  {
    id: "m-2",
    nameFa: "نگار رضایی",
    nameEn: "Negar Rezaei",
    email: "negar@pingdesk.app",
    role: "SUPERVISOR",
    online: true,
  },
  {
    id: "m-3",
    nameFa: "سهیل کریمی",
    nameEn: "Soheil Karimi",
    email: "soheil@pingdesk.app",
    role: "AGENT",
    online: false,
  },
];

const INITIAL_DEPARTMENTS: readonly DepartmentCard[] = [
  {
    id: "d-1",
    nameFa: "فروش و مشاوره خرید",
    nameEn: "Sales & Pre-Purchase",
    descFa: "راهنمایی برای انتخاب پلن، تخفیف‌ها و ثبت سفارش",
    descEn: "Help with plan selection, discounts, and order placement",
    emoji: "💼",
    color: "#6366F1",
    isDefault: true,
    isEnabled: true,
    specialistId: "m-1",
  },
  {
    id: "d-2",
    nameFa: "پشتیبانی فنی و باگ",
    nameEn: "Technical Support & Bugs",
    descFa: "رفع خطاهای سایت، نصب اسکریپت و مشکلات فنی",
    descEn: "Troubleshooting site issues, embed script setup, and bug reports",
    emoji: "🛠️",
    color: "#22D3EE",
    isDefault: true,
    isEnabled: true,
    specialistId: "m-2",
  },
  {
    id: "d-3",
    nameFa: "امور مالی و فاکتور",
    nameEn: "Billing & Invoices",
    descFa: "پیگیری پرداخت‌ها، استرداد وجه و صدور فاکتور",
    descEn: "Payments, refunds, billing cycles, and tax invoices",
    emoji: "💳",
    color: "#10B981",
    isDefault: true,
    isEnabled: true,
    specialistId: "m-1",
  },
  {
    id: "d-4",
    nameFa: "مشاوره دوره‌ها و آموزش",
    nameEn: "Courses & Training",
    descFa: "سوالات مربوط به سرفصل‌ها، دسترسی دوره و مدرک",
    descEn: "Questions about curriculum, course access, and certificates",
    emoji: "🎓",
    color: "#F59E0B",
    isDefault: true,
    isEnabled: false,
    specialistId: "m-3",
  },
  {
    id: "d-5",
    nameFa: "پشتیبانی عمومی",
    nameEn: "General Support",
    descFa: "سایر سوالات، پیشنهادات و همکاری تجاری",
    descEn: "General inquiries, feedback, and partnership requests",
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
  const { locale, t, pushToast } = useApp();
  const isFa = locale === "fa";

  const [tab, setTab] = useState<"departments" | "members" | "macros">("departments");
  const [departments, setDepartments] = useState<readonly DepartmentCard[]>(INITIAL_DEPARTMENTS);
  const [members, setMembers] = useState<readonly TeamMember[]>(INITIAL_MEMBERS);

  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newEmoji, setNewEmoji] = useState("🚀");
  const [newSpecialist, setNewSpecialist] = useState("m-1");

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
    pushToast({
      title: t("کارشناس مسئول دپارتمان به‌روزرسانی شد", "Department specialist updated"),
      variant: "success",
    });
  };

  const handleCreateDept = () => {
    if (!newName.trim()) return;
    const trimmedName = newName.trim();
    const trimmedDesc = newDesc.trim();
    setDepartments((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        nameFa: trimmedName,
        nameEn: trimmedName,
        descFa: trimmedDesc || "دپارتمان اختصاصی سایت",
        descEn: trimmedDesc || "Custom site department",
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
    pushToast({
      title: t("دپارتمان جدید ساخته و فعال شد", "Custom department created and enabled"),
      variant: "success",
    });
  };

  const handleInvite = () => {
    if (!inviteEmail.trim()) return;
    const handle = inviteEmail.split("@")[0] ?? "Member";
    setMembers((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        nameFa: handle,
        nameEn: handle,
        email: inviteEmail.trim().toLowerCase(),
        role: inviteRole,
        online: false,
      },
    ]);
    setInviteEmail("");
    setInviteOpen(false);
    pushToast({
      title: t(
        "دعوت‌نامه ایمیلی با توکن یک‌بارمصرف ایجاد شد",
        "Single-use email invitation token created",
      ),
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
              { label: t("تیم و دپارتمان‌ها", "Team & Departments") },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">
            {t("مدیریت تیم و دپارتمان‌های انتخابی", "Team & Selectable Departments")}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {t(
              "دپارتمان‌های پیش‌فرض هرگز به اشتباه حذف نمی‌شوند؛ کافیست تیک آن‌ها را بزنید یا بردارید و کارشناس مجزا تعیین کنید.",
              "Starter departments can never be accidentally deleted — toggle them via checkboxes and assign dedicated specialists.",
            )}
          </p>
        </div>

        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            {
              value: "departments",
              label: t(
                `دپارتمان‌ها (${activeCount}/${departments.length})`,
                `Departments (${activeCount}/${departments.length})`,
              ),
            },
            {
              value: "members",
              label: t(`اعضای تیم (${members.length})`, `Members (${members.length})`),
            },
            { value: "macros", label: t("پاسخ‌های آماده", "Macros") },
          ]}
        />
      </div>

      {tab === "departments" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">
                {t(`${activeCount} دپارتمان فعال`, `${activeCount} active departments`)}
              </strong>{" "}
              {t("در ویجت سایت نمایش داده می‌شود.", "currently shown in your chat widget.")}
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setDeptModalOpen(true)}
            >
              {t("ساخت دپارتمان اختصاصی", "New Custom Department")}
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {departments.map((dept) => {
              const deptName = isFa ? dept.nameFa : dept.nameEn;
              return (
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
                            {deptName}
                          </h2>
                          <Badge tone={dept.isDefault ? "neutral" : "primary"} className="mt-1">
                            {dept.isDefault
                              ? t("پیش‌فرض ایمن", "Safe Default")
                              : t("اختصاصی", "Custom")}
                          </Badge>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={dept.isEnabled}
                        aria-label={`Toggle ${deptName}`}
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
                      {isFa ? dept.descFa : dept.descEn}
                    </p>
                  </div>

                  <CustomSelect
                    label={t("کارشناس مسئول این بخش", "Assigned Specialist")}
                    value={dept.specialistId}
                    onChange={(val) => updateSpecialist(dept.id, val)}
                    options={members.map((m) => ({
                      value: m.id,
                      label: isFa ? m.nameFa : m.nameEn,
                      subtitle: m.role,
                      badge: m.online ? t("آنلاین", "Online") : t("آفلاین", "Offline"),
                    }))}
                  />
                </div>
              );
            })}
          </div>
        </div>
      ) : tab === "members" ? (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--primary-soft-fg)]" />
              <h2 className="text-sm font-bold">
                {t("اعضای تیم و سطوح دسترسی (RBAC)", "Team Members & RBAC Roles")}
              </h2>
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<UserPlus className="h-4 w-4" />}
              onClick={() => setInviteOpen(true)}
            >
              {t("دعوت عضو جدید", "Invite Member")}
            </Button>
          </div>

          <div className="divide-y divide-[var(--border-default)]">
            {members.map((m) => {
              const memberName = isFa ? m.nameFa : m.nameEn;
              return (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div className="flex items-center gap-3">
                    <Avatar name={memberName} status={m.online ? "online" : "offline"} />
                    <div>
                      <p className="text-sm font-bold">{memberName}</p>
                      <p className="font-mono text-xs text-[var(--text-muted)]">{m.email}</p>
                    </div>
                  </div>
                  <Badge tone={m.role === "OWNER" ? "primary" : "info"}>
                    <Shield className="h-3 w-3" />
                    {m.role}
                  </Badge>
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        <Card className="space-y-3 p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--primary-soft-fg)]" />
            <h2 className="text-sm font-bold">
              {t("پاسخ‌های آماده (Shared & Personal Macros)", "Shared & Personal Macros")}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {t(
              "در صندوق گفتگو کافیست کاراکتر / را تایپ کنید تا پاسخ‌های زیر بلافاصله درج شوند.",
              "Type / inside the Live Inbox composer to insert any macro below instantly.",
            )}
          </p>
          <div className="grid gap-3 md:grid-cols-3">
            {[
              {
                code: "/salam",
                title: t("خوش‌آمدگویی سریع", "Quick Greeting"),
                scope: t("تیمی", "Shared"),
              },
              {
                code: "/install",
                title: t("راهنمای نصب اسکریپت", "Widget Install Guide"),
                scope: t("تیمی", "Shared"),
              },
              {
                code: "/resolved",
                title: t("پایان محترمانه گفتگو", "Polite Closing"),
                scope: t("شخصی", "Personal"),
              },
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
        title={t("ساخت دپارتمان اختصاصی جدید", "Create Custom Department")}
        description={t(
          "این دپارتمان در لیست چک‌باکس‌ها اضافه می‌شود و می‌توانید هر زمان آن را فعال یا غیرفعال کنید.",
          "This department will appear in your checkbox grid and can be toggled on or off anytime.",
        )}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setDeptModalOpen(false)}>
              {t("انصراف", "Cancel")}
            </Button>
            <Button variant="primary" size="sm" onClick={handleCreateDept}>
              {t("ایجاد و فعال‌سازی", "Create & Enable")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label={t("نام دپارتمان", "Department Name")}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t("مثلاً: پیگیری مرسولات پستی", "e.g. Order Shipping & Tracking")}
          />
          <Textarea
            label={t("توضیح کوتاه برای مشتری", "Short Customer Description")}
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder={t(
              "مثلاً: استعلام وضعیت ارسال و کد رهگیری مرسوله",
              "e.g. Check shipment status and tracking codes",
            )}
          />
          <div>
            <p className="mb-2 text-xs font-medium text-[var(--text-secondary)]">
              {t("انتخاب آیکون", "Choose Icon")}
            </p>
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
            label={t("کارشناس مسئول", "Assigned Specialist")}
            value={newSpecialist}
            onChange={setNewSpecialist}
            options={members.map((m) => ({
              value: m.id,
              label: isFa ? m.nameFa : m.nameEn,
              subtitle: m.role,
            }))}
          />
        </div>
      </Modal>

      {/* Invite Member Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title={t("دعوت همکار به فضای کاری", "Invite Teammate to Workspace")}
        description={t(
          "دعوت‌نامه با توکن یک‌بارمصرف SHA-256 و انقضای ۷۲ ساعته ساخته می‌شود.",
          "Generates a single-use SHA-256 invitation token valid for 72 hours.",
        )}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setInviteOpen(false)}>
              {t("انصراف", "Cancel")}
            </Button>
            <Button variant="primary" size="sm" onClick={handleInvite}>
              {t("ارسال دعوت‌نامه", "Send Invitation")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label={t("ایمیل همکار", "Teammate Email")}
            type="email"
            dir="ltr"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="teammate@company.com"
          />
          <CustomSelect
            label={t("نقش کاربری (RBAC)", "Tenant Role (RBAC)")}
            value={inviteRole}
            onChange={(v) => setInviteRole(v as Exclude<TenantRole, "OWNER">)}
            options={[
              {
                value: "ADMIN",
                label: t("مدیر سایت (ADMIN)", "Admin (ADMIN)"),
                subtitle: t("مدیریت تیم، ویجت و تنظیمات", "Manage team, widget, and settings"),
              },
              {
                value: "SUPERVISOR",
                label: t("سرپرست (SUPERVISOR)", "Supervisor (SUPERVISOR)"),
                subtitle: t("نظارت SLA و تخصیص گفتگو", "SLA oversight and routing assignment"),
              },
              {
                value: "AGENT",
                label: t("پشتیبان (AGENT)", "Support Agent (AGENT)"),
                subtitle: t(
                  "پاسخ‌گویی به گفتگوها و یادداشت داخلی",
                  "Reply to chats and write internal notes",
                ),
              },
              {
                value: "VIEWER",
                label: t("ناظر (VIEWER)", "Viewer (VIEWER)"),
                subtitle: t(
                  "دسترسی فقط خواندنی به گزارش‌ها",
                  "Read-only access to analytics and threads",
                ),
              },
            ]}
          />
        </div>
      </Modal>
    </div>
  );
}
