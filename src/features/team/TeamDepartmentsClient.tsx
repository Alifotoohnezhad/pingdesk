"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Avatar, Badge, Breadcrumb, Card } from "@/components/ui/DataDisplay";
import { Input, SegmentedControl, Textarea } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Overlays";
import { localizeApiError } from "@/lib/errors/localize-api-error";
import {
  canManageTargetRole,
  hasSitePermission,
  hasWorkspacePermission,
  type TenantRole,
} from "@/config/permissions";

interface ApiEnvelope<T> {
  readonly success?: boolean;
  readonly data?: T;
  readonly error?: { readonly code?: string; readonly message?: string };
}

interface DepartmentItem {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly emoji: string;
  readonly color: string;
  readonly is_default: boolean;
  readonly is_custom: boolean;
  readonly is_enabled: boolean;
  readonly department_members?: readonly { readonly user_id: string }[];
}

interface TeamMemberItem {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: TenantRole;
  readonly online: boolean;
}

interface PendingInvitationItem {
  readonly id: string;
  readonly email: string;
  readonly role: string;
  readonly expires_at: string;
}

const EMOJI_CHOICES = ["💼", "🛠️", "💳", "🎓", "💬", "🚀", "📦", "🔒", "📱", "🎨"] as const;

function formatTenantRole(role: string, isFa: boolean): string {
  const map: Record<string, [string, string]> = {
    OWNER: ["مالک (OWNER)", "OWNER"],
    ADMIN: ["مدیر (ADMIN)", "ADMIN"],
    SUPERVISOR: ["سرپرست (SUPERVISOR)", "SUPERVISOR"],
    AGENT: ["پشتیبان (AGENT)", "AGENT"],
    VIEWER: ["مشاهده‌گر (VIEWER)", "VIEWER"],
  };
  const entry = map[role];
  if (!entry) return role;
  return isFa ? entry[0] : entry[1];
}

export function TeamDepartmentsClient({
  workspaceId,
  workspaceSlug,
  siteId,
}: {
  readonly workspaceId: string | null;
  readonly workspaceSlug: string;
  readonly siteId: string;
}) {
  const { locale, t, pushToast } = useApp();
  const isFa = locale === "fa";

  const [tab, setTab] = useState<"departments" | "members">("departments");
  const [departments, setDepartments] = useState<readonly DepartmentItem[]>([]);
  const [members, setMembers] = useState<readonly TeamMemberItem[]>([]);
  const [pendingInvitations, setPendingInvitations] = useState<readonly PendingInvitationItem[]>(
    [],
  );
  const [currentRole, setCurrentRole] = useState<TenantRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newEmoji, setNewEmoji] = useState("🚀");
  const [newSpecialist, setNewSpecialist] = useState("");
  const [submittingDept, setSubmittingDept] = useState(false);
  const [deptFormError, setDeptFormError] = useState<string | null>(null);
  const [deptShakeKey, setDeptShakeKey] = useState(0);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Exclude<TenantRole, "OWNER">>("AGENT");
  const [submittingInvite, setSubmittingInvite] = useState(false);
  const [inviteFormError, setInviteFormError] = useState<string | null>(null);
  const [inviteShakeKey, setInviteShakeKey] = useState(0);
  const [lastInviteLink, setLastInviteLink] = useState<string | null>(null);

  const canManageDepts = currentRole ? hasSitePermission(currentRole, "department:manage") : false;
  const canManageTeam = currentRole ? hasWorkspacePermission(currentRole, "team:manage") : false;

  const loadAll = useCallback(async () => {
    if (!workspaceId) {
      setLoading(false);
      setErrorMsg(t("فضای کاری معتبر یافت نشد.", "No authorized workspace found for this site."));
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const sp = new URLSearchParams({ workspaceId, siteId });
      const [deptRes, teamRes] = await Promise.all([
        fetch(`/api/v1/departments?${sp.toString()}`, { cache: "no-store" }),
        fetch(`/api/v1/team/members?${sp.toString()}`, { cache: "no-store" }),
      ]);

      const deptJson = (await deptRes.json().catch(() => ({}))) as ApiEnvelope<
        readonly DepartmentItem[]
      >;
      const teamJson = (await teamRes.json().catch(() => ({}))) as ApiEnvelope<{
        currentRole: TenantRole;
        members: readonly TeamMemberItem[];
        pendingInvitations: readonly PendingInvitationItem[];
      }>;

      if (!deptRes.ok || !deptJson.success || !Array.isArray(deptJson.data)) {
        setErrorMsg(
          localizeApiError(deptJson.error, locale, {
            fa: "بارگذاری دپارتمان‌ها ناموفق بود.",
            en: "Failed to load departments.",
          }),
        );
      } else {
        setDepartments(deptJson.data);
      }

      if (!teamRes.ok || !teamJson.success || !teamJson.data) {
        setErrorMsg(
          localizeApiError(teamJson.error, locale, {
            fa: "بارگذاری اعضای تیم ناموفق بود.",
            en: "Failed to load team members.",
          }),
        );
      } else {
        setCurrentRole(teamJson.data.currentRole);
        setMembers(teamJson.data.members);
        setPendingInvitations(teamJson.data.pendingInvitations ?? []);
        if (!newSpecialist && teamJson.data.members[0]) {
          setNewSpecialist(teamJson.data.members[0].id);
        }
      }
    } catch {
      setErrorMsg(t("خطا در ارتباط با سرور.", "Network error loading team and departments."));
    } finally {
      setLoading(false);
    }
  }, [workspaceId, siteId, locale, t, newSpecialist]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAll();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadAll]);

  const activeCount = departments.filter((d) => d.is_enabled).length;

  const toggleDept = async (dept: DepartmentItem) => {
    if (!workspaceId || !canManageDepts) return;
    setBusyId(dept.id);
    try {
      const res = await fetch("/api/v1/departments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          siteId,
          departmentId: dept.id,
          isEnabled: !dept.is_enabled,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<unknown>;
      if (!res.ok || !json.success) {
        pushToast({
          title: localizeApiError(json.error, locale, {
            fa: "تغییر وضعیت دپارتمان ناموفق بود.",
            en: "Failed to update department.",
          }),
          variant: "danger",
        });
        return;
      }
      await loadAll();
    } catch {
      pushToast({ title: t("خطای شبکه", "Network error"), variant: "danger" });
    } finally {
      setBusyId(null);
    }
  };

  const updateSpecialist = async (deptId: string, specialistId: string) => {
    if (!workspaceId || !canManageDepts) return;
    setBusyId(deptId);
    try {
      const res = await fetch("/api/v1/departments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          siteId,
          departmentId: deptId,
          assignedAgentIds: specialistId ? [specialistId] : [],
        }),
      });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<unknown>;
      if (!res.ok || !json.success) {
        pushToast({
          title: localizeApiError(json.error, locale, {
            fa: "تغییر کارشناس دپارتمان ناموفق بود.",
            en: "Failed to assign specialist.",
          }),
          variant: "danger",
        });
        return;
      }
      await loadAll();
      pushToast({
        title: t("کارشناس مسئول دپارتمان در سرور ذخیره شد", "Department specialist saved"),
        variant: "success",
      });
    } catch {
      pushToast({ title: t("خطای شبکه", "Network error"), variant: "danger" });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteDept = async (dept: DepartmentItem) => {
    if (!workspaceId || !canManageDepts || dept.is_default) return;
    setBusyId(dept.id);
    try {
      const sp = new URLSearchParams({ workspaceId, siteId, departmentId: dept.id });
      const res = await fetch(`/api/v1/departments?${sp.toString()}`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<unknown>;
      if (!res.ok || !json.success) {
        pushToast({
          title: localizeApiError(json.error, locale, {
            fa: "حذف دپارتمان ناموفق بود.",
            en: "Failed to delete department.",
          }),
          variant: "danger",
        });
        return;
      }
      await loadAll();
      pushToast({
        title: t("دپارتمان سفارشی حذف شد", "Custom department deleted"),
        variant: "success",
      });
    } catch {
      pushToast({ title: t("خطای شبکه", "Network error"), variant: "danger" });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateDept = async () => {
    if (!workspaceId || !canManageDepts) return;
    if (newName.trim().length < 2) {
      const msg = t(
        "لطفاً نام دپارتمان را وارد کنید (حداقل ۲ کاراکتر).",
        "Please enter a department name (at least 2 characters).",
      );
      setDeptFormError(msg);
      setDeptShakeKey((k) => k + 1);
      pushToast({ title: msg, variant: "danger" });
      return;
    }
    setDeptFormError(null);
    setSubmittingDept(true);
    try {
      const res = await fetch("/api/v1/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          siteId,
          name: newName.trim(),
          description: newDesc.trim(),
          emoji: newEmoji,
          color: "#6366F1",
          greetingMessage: "",
          isEnabled: true,
          ...(newSpecialist ? { assignedAgentIds: [newSpecialist] } : {}),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<unknown>;
      if (!res.ok || !json.success) {
        pushToast({
          title: localizeApiError(json.error, locale, {
            fa: "ساخت دپارتمان جدید ناموفق بود.",
            en: "Failed to create department.",
          }),
          variant: "danger",
        });
        return;
      }
      setNewName("");
      setNewDesc("");
      setDeptModalOpen(false);
      await loadAll();
      pushToast({
        title: t("دپارتمان جدید در دیتابیس ساخته شد", "Custom department created"),
        variant: "success",
      });
    } catch {
      pushToast({ title: t("خطای شبکه", "Network error"), variant: "danger" });
    } finally {
      setSubmittingDept(false);
    }
  };

  const handleInvite = async () => {
    if (!workspaceId || !canManageTeam) return;
    const cleaned = inviteEmail.trim().toLowerCase();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!cleaned) {
      const msg = t(
        "لطفاً آدرس ایمیل همکار را پیش از ایجاد دعوت‌نامه وارد کنید.",
        "Please enter a teammate email address before creating an invitation.",
      );
      setInviteFormError(msg);
      setInviteShakeKey((k) => k + 1);
      pushToast({ title: msg, variant: "danger" });
      return;
    }
    if (!emailPattern.test(cleaned)) {
      const msg = t(
        "فرمت آدرس ایمیل معتبر نیست (مثال: teammate@company.com).",
        "Invalid email format (e.g. teammate@company.com).",
      );
      setInviteFormError(msg);
      setInviteShakeKey((k) => k + 1);
      pushToast({ title: msg, variant: "danger" });
      return;
    }
    setInviteFormError(null);
    setSubmittingInvite(true);
    try {
      const res = await fetch("/api/v1/team/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          siteId,
          email: inviteEmail.trim().toLowerCase(),
          role: inviteRole,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<{
        invitePath?: string;
      }>;
      if (!res.ok || !json.success || !json.data?.invitePath) {
        pushToast({
          title: localizeApiError(json.error, locale, {
            fa: "ارسال دعوت‌نامه ناموفق بود.",
            en: "Failed to create team invitation.",
          }),
          variant: "danger",
        });
        return;
      }

      const fullUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}${json.data.invitePath}`
          : json.data.invitePath;
      setLastInviteLink(fullUrl);
      setInviteEmail("");
      setInviteOpen(false);
      await loadAll();
      pushToast({
        title: t("دعوت‌نامه یک‌بارمصرف امن در سرور ایجاد شد", "Single-use invitation created"),
        variant: "success",
      });
    } catch {
      pushToast({ title: t("خطای شبکه", "Network error"), variant: "danger" });
    } finally {
      setSubmittingInvite(false);
    }
  };

  const invitableRoles: Array<{ value: Exclude<TenantRole, "OWNER">; label: string }> = (
    ["ADMIN", "SUPERVISOR", "AGENT", "VIEWER"] as const
  )
    .filter((r) => (currentRole ? canManageTargetRole(currentRole, r) : false))
    .map((r) => ({ value: r, label: formatTenantRole(r, isFa) }));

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
            {t("مدیریت تیم و دپارتمان‌ها", "Team & Departments")}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {t(
              "دپارتمان‌های سیستمی توسط دیتابیس محافظت می‌شوند و تمام عملیات با RBAC سمت سرور ثبت می‌گردد.",
              "System departments are database-protected and all mutations enforce server-side RBAC.",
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
              icon: <Sparkles className="h-3.5 w-3.5" />,
            },
            {
              value: "members",
              label: t(`اعضای تیم (${members.length})`, `Team (${members.length})`),
              icon: <Users className="h-3.5 w-3.5" />,
            },
          ]}
        />
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-fg)]"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadAll()}
          >
            {t("تلاش مجدد", "Retry")}
          </Button>
        </div>
      ) : null}

      {lastInviteLink ? (
        <Card elevated className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[var(--success-fg)]">
              {t(
                "لینک دعوت یک‌بارمصرف ایجاد شد (فقط همین یک بار نمایش داده می‌شود):",
                "One-time invitation link created (shown once):",
              )}
            </p>
            <code
              dir="ltr"
              className="mt-1 block truncate font-mono text-xs text-[var(--text-secondary)]"
            >
              {lastInviteLink}
            </code>
          </div>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Copy className="h-3.5 w-3.5" />}
            onClick={() => {
              void navigator.clipboard.writeText(lastInviteLink);
              pushToast({ title: t("لینک کپی شد", "Link copied"), variant: "info" });
            }}
          >
            {t("کپی لینک", "Copy Link")}
          </Button>
        </Card>
      ) : null}

      {loading ? (
        <Card
          elevated
          className="flex items-center justify-center gap-2 py-12 text-xs text-[var(--text-muted)]"
        >
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("در حال بارگذاری اطلاعات تیم و دپارتمان‌ها...", "Loading team and departments...")}
        </Card>
      ) : tab === "departments" ? (
        <div className="space-y-4">
          {canManageDepts ? (
            <div className="flex justify-end">
              <Button
                variant="primary"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => setDeptModalOpen(true)}
              >
                {t("ساخت دپارتمان سفارشی", "Create Custom Department")}
              </Button>
            </div>
          ) : null}

          {departments.length === 0 ? (
            <Card elevated className="p-8 text-center text-xs text-[var(--text-muted)]">
              {t("هیچ دپارتمانی برای این سایت ثبت نشده است.", "No departments configured yet.")}
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {departments.map((d) => {
                const primaryUserId = d.department_members?.[0]?.user_id ?? "";
                return (
                  <Card key={d.id} elevated className="space-y-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          disabled={!canManageDepts || busyId === d.id}
                          onClick={() => void toggleDept(d)}
                          aria-label={t("تغییر وضعیت فعال دپارتمان", "Toggle department enabled")}
                          className={[
                            "mt-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                            d.is_enabled
                              ? "border-[var(--primary-border)] bg-[var(--primary-bg)] text-white"
                              : "border-[var(--border-strong)] bg-[var(--bg-subtle)]",
                          ].join(" ")}
                        >
                          {d.is_enabled ? <Check className="h-3.5 w-3.5" /> : null}
                        </button>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base">{d.emoji}</span>
                            <h2 className="text-sm font-bold text-[var(--text-primary)]">
                              {d.name}
                            </h2>
                            {d.is_default ? (
                              <Badge tone="neutral">
                                <Shield className="h-3 w-3" />
                                {t("پیش‌فرض محافظت‌شده", "Protected Default")}
                              </Badge>
                            ) : (
                              <Badge tone="primary">{t("سفارشی", "Custom")}</Badge>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[var(--text-muted)]">
                            {d.description || t("بدون توضیح", "No description")}
                          </p>
                        </div>
                      </div>

                      {!d.is_default && canManageDepts ? (
                        <Button
                          size="sm"
                          variant="danger"
                          loading={busyId === d.id}
                          leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => void handleDeleteDept(d)}
                        >
                          {t("حذف", "Delete")}
                        </Button>
                      ) : null}
                    </div>

                    {members.length > 0 ? (
                      <div className="border-t border-[var(--border-default)] pt-3">
                        <CustomSelect
                          label={t("کارشناس مسئول", "Assigned Specialist")}
                          value={primaryUserId}
                          onChange={(val) => void updateSpecialist(d.id, val)}
                          options={[
                            { value: "", label: t("تخصیص‌نیافته", "Unassigned") },
                            ...members.map((m) => ({
                              value: m.id,
                              label: `${m.name} (${formatTenantRole(m.role, isFa)})`,
                            })),
                          ]}
                        />
                      </div>
                    ) : null}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {canManageTeam && invitableRoles.length > 0 ? (
            <div className="flex justify-end">
              <Button
                variant="primary"
                leftIcon={<UserPlus className="h-4 w-4" />}
                onClick={() => {
                  setInviteRole(invitableRoles[0]?.value ?? "AGENT");
                  setInviteOpen(true);
                }}
              >
                {t("دعوت عضو جدید", "Invite Team Member")}
              </Button>
            </div>
          ) : null}

          <Card elevated className="divide-y divide-[var(--border-default)]">
            {members.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                {t("عضوی در این سایت یافت نشد.", "No active site members found.")}
              </div>
            ) : (
              members.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3">
                    <Avatar name={m.name} size="sm" status={m.online ? "online" : "offline"} />
                    <div>
                      <p className="text-sm font-bold text-[var(--text-primary)]">{m.name}</p>
                      <p className="font-mono text-xs text-[var(--text-muted)]">{m.email}</p>
                    </div>
                  </div>
                  <Badge tone={m.role === "OWNER" || m.role === "ADMIN" ? "primary" : "neutral"}>
                    {formatTenantRole(m.role, isFa)}
                  </Badge>
                </div>
              ))
            )}
          </Card>

          {pendingInvitations.length > 0 ? (
            <Card elevated className="space-y-3 p-5">
              <h3 className="text-xs font-bold text-[var(--text-secondary)]">
                {t("دعوت‌نامه‌های در انتظار پذیرش", "Pending Invitations")}
              </h3>
              <div className="space-y-2">
                {pendingInvitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-mono">{inv.email}</span>
                    <div className="flex items-center gap-2">
                      <Badge tone="warning">{formatTenantRole(inv.role, isFa)}</Badge>
                      <span className="text-[var(--text-muted)]">
                        {new Date(inv.expires_at).toLocaleDateString(isFa ? "fa-IR" : "en-US")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
        </div>
      )}

      {/* Create Custom Department Modal */}
      <Modal
        open={deptModalOpen}
        onClose={() => {
          setDeptModalOpen(false);
          setDeptFormError(null);
        }}
        title={t("ایجاد دپارتمان سفارشی جدید", "Create Custom Department")}
      >
        <div className="space-y-4">
          <div
            key={`dept-modal-shake-${deptShakeKey}`}
            className={deptFormError ? "pd-input-shake" : ""}
          >
            <Input
              label={t("نام دپارتمان", "Department Name")}
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (deptFormError) setDeptFormError(null);
              }}
              placeholder={t("مثلاً: پشتیبانی سازمانی VIP", "e.g. Enterprise VIP Support")}
            />
          </div>
          <Textarea
            label={t("توضیح کوتاه", "Description")}
            rows={2}
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              {t("ایموجی", "Emoji")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {EMOJI_CHOICES.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setNewEmoji(em)}
                  className={[
                    "flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border text-base",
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
          {deptFormError ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger-fg)]"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{deptFormError}</span>
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                setDeptModalOpen(false);
                setDeptFormError(null);
              }}
            >
              {t("انصراف", "Cancel")}
            </Button>
            <Button
              variant="primary"
              loading={submittingDept}
              onClick={() => void handleCreateDept()}
            >
              {t("ایجاد دپارتمان", "Create Department")}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Invite Member Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => {
          setInviteOpen(false);
          setInviteFormError(null);
        }}
        title={t("دعوت عضو جدید به سایت", "Invite Member to Site")}
      >
        <div className="space-y-4">
          <div
            key={`invite-modal-shake-${inviteShakeKey}`}
            className={inviteFormError ? "pd-input-shake" : ""}
          >
            <Input
              label={t("ایمیل همکار", "Teammate Email")}
              type="email"
              dir="ltr"
              value={inviteEmail}
              onChange={(e) => {
                setInviteEmail(e.target.value);
                if (inviteFormError) setInviteFormError(null);
              }}
              placeholder="teammate@company.com"
            />
          </div>
          <CustomSelect
            label={t("نقش RBAC", "RBAC Role")}
            value={inviteRole}
            onChange={(v) => setInviteRole(v as Exclude<TenantRole, "OWNER">)}
            options={invitableRoles}
          />
          {inviteFormError ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger-fg)]"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{inviteFormError}</span>
            </div>
          ) : null}
          <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
            {t(
              "پس از ثبت، یک لینک امن یک‌بارمصرف با انقضای ۷۲ ساعته تولید می‌شود تا مستقیماً برای همکار خود ارسال کنید.",
              "Creates a secure 72-hour single-use invite link that you can copy and share directly with your teammate.",
            )}
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                setInviteOpen(false);
                setInviteFormError(null);
              }}
            >
              {t("انصراف", "Cancel")}
            </Button>
            <Button
              variant="primary"
              loading={submittingInvite}
              onClick={() => void handleInvite()}
            >
              {t("ساخت لینک دعوت امن", "Create Invitation")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
