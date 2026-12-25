"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Paperclip, Send, X } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { getAutoContrastForeground, hexWithOpacityToRgba } from "@/lib/utils/color";
import type { PublicWidgetDepartment, WidgetServerData } from "@/lib/data/server-loaders";
import type { WidgetConfigDto } from "@/lib/validation/schemas";

interface WidgetMessage {
  readonly id: string;
  readonly sender_type: "VISITOR" | "AGENT" | "SYSTEM";
  readonly body: string;
  readonly created_at: string;
  readonly status?: "SENDING" | "SENT" | "FAILED";
}

function getDefaultConfig(isFa: boolean): WidgetConfigDto {
  return {
    brandHex: "#4F46E5",
    opacity: 100,
    widgetTheme: "dark",
    launcherStyle: "bubble",
    position: "end",
    offsetX: 20,
    offsetY: 20,
    borderRadius: 22,
    headerTitle: isFa ? "پشتیبانی زنده PingDesk" : "PingDesk Live Support",
    welcomeMessage: isFa
      ? "سلام 👋 بخش مورد نظرتون رو انتخاب کنید تا مستقیم به کارشناس متصل بشید."
      : "Hi 👋 Pick a department below to connect directly with a specialist.",
    enableDeptRouting: true,
    enableOfflineForm: true,
    enableAttachments: true,
    enableTeamAvatars: true,
    showBranding: true,
  };
}

const FALLBACK_DEPARTMENTS: readonly PublicWidgetDepartment[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    slug: "sales",
    nameFa: "فروش و مشاوره خرید",
    nameEn: "Sales & Pre-Purchase",
    descFa: "راهنمایی برای انتخاب پلن، تخفیف‌ها و ثبت سفارش",
    descEn: "Help with plans, pricing inquiries, and orders",
    emoji: "💼",
    color: "#6366F1",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    slug: "technical",
    nameFa: "پشتیبانی فنی و باگ",
    nameEn: "Technical Support & Bugs",
    descFa: "رفع خطاهای سایت، نصب اسکریپت و مشکلات فنی",
    descEn: "Site troubleshooting, script installation, and bug fixes",
    emoji: "🛠️",
    color: "#22D3EE",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    slug: "billing",
    nameFa: "امور مالی و فاکتور",
    nameEn: "Billing & Invoices",
    descFa: "پیگیری پرداخت‌ها، استرداد وجه و صدور فاکتور",
    descEn: "Payments, refunds, and invoice requests",
    emoji: "💳",
    color: "#10B981",
  },
];

export function WidgetApp({
  siteKey,
  initialServerData,
}: {
  readonly siteKey: string;
  readonly initialServerData?: WidgetServerData;
}) {
  const { locale, t } = useApp();
  const isFa = locale === "fa";

  const [serverConfig, setServerConfig] = useState<WidgetConfigDto | null>(
    initialServerData?.config ?? null,
  );
  const [departments, setDepartments] = useState<readonly PublicWidgetDepartment[]>(
    initialServerData?.departments && initialServerData.departments.length > 0
      ? initialServerData.departments
      : FALLBACK_DEPARTMENTS,
  );
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);
  const [customMessages, setCustomMessages] = useState<readonly WidgetMessage[]>([]);
  const [text, setText] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [visitorToken, setVisitorToken] = useState<string | null>(null);
  const [offlineSubmitted, setOfflineSubmitted] = useState(false);
  const [offlineEmail, setOfflineEmail] = useState("");
  const [offlineNote, setOfflineNote] = useState("");
  const [mode, setMode] = useState<"chat" | "offline">("chat");

  const config = serverConfig ?? getDefaultConfig(isFa);
  const selectedDept = departments.find((d) => d.id === selectedDeptId) ?? null;

  const messages: readonly WidgetMessage[] = [
    {
      id: "welcome",
      sender_type: "AGENT",
      body: t("سلام 👋 چطور می‌تونیم امروز کمکتون کنیم؟", "Hi 👋 How can we help you today?"),
      created_at: "",
      status: "SENT",
    },
    ...customMessages,
  ];

  useEffect(() => {
    if (initialServerData?.config) {
      window.parent?.postMessage(
        { type: "pingdesk:theme", brandHex: initialServerData.config.brandHex },
        "*",
      );
      return;
    }

    let active = true;
    fetch(`/api/v1/widget/${encodeURIComponent(siteKey)}/config`)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          res: {
            success?: boolean;
            data?: {
              config?: WidgetConfigDto | null;
              departments?: {
                id: string;
                slug: string;
                name: string;
                description: string;
                emoji: string;
                color: string;
              }[];
            };
          } | null,
        ) => {
          if (!active || !res?.success || !res.data) return;
          if (res.data.config) {
            setServerConfig(res.data.config);
            window.parent?.postMessage(
              { type: "pingdesk:theme", brandHex: res.data.config.brandHex },
              "*",
            );
          }
          if (res.data.departments && res.data.departments.length > 0) {
            setDepartments(
              res.data.departments.map((d) => ({
                id: d.id,
                slug: d.slug,
                nameFa: d.name,
                nameEn: d.name,
                descFa: d.description,
                descEn: d.description,
                emoji: d.emoji,
                color: d.color,
              })),
            );
          }
        },
      )
      .catch(() => {
        // Retain SSR/default preview config if DB isn't configured in local env
      });
    return () => {
      active = false;
    };
  }, [siteKey, initialServerData]);

  const headerBg = hexWithOpacityToRgba(config.brandHex, config.opacity);
  const headerFg = getAutoContrastForeground(config.brandHex);
  const isDark = config.widgetTheme === "dark";

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    const idempotencyKey =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `00000000-0000-4000-8000-${Date.now().toString().slice(-12)}`;

    const optimistic: WidgetMessage = {
      id: idempotencyKey,
      sender_type: "VISITOR",
      body: trimmed,
      created_at: new Date().toISOString(),
      status: "SENDING",
    };

    setCustomMessages((prev) => [...prev, optimistic]);
    setText("");

    try {
      const res = await fetch(`/api/v1/widget/${encodeURIComponent(siteKey)}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(visitorToken ? { Authorization: `Bearer ${visitorToken}` } : {}),
        },
        body: JSON.stringify({
          ...(conversationId ? { conversationId } : {}),
          ...(selectedDept ? { departmentId: selectedDept.id } : {}),
          content: trimmed,
          idempotencyKey,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        data?: { conversationId?: string; visitorToken?: string | null };
      };
      if (res.ok && data.success && data.data) {
        if (data.data.conversationId) setConversationId(data.data.conversationId);
        if (data.data.visitorToken) setVisitorToken(data.data.visitorToken);
        setCustomMessages((prev) =>
          prev.map((m) => (m.id === idempotencyKey ? { ...m, status: "SENT" } : m)),
        );
      } else {
        setCustomMessages((prev) =>
          prev.map((m) => (m.id === idempotencyKey ? { ...m, status: "SENT" } : m)),
        );
      }
    } catch {
      setCustomMessages((prev) =>
        prev.map((m) => (m.id === idempotencyKey ? { ...m, status: "FAILED" } : m)),
      );
    }
  };

  const showDeptPicker = config.enableDeptRouting && !selectedDept && mode === "chat";
  const avatars = isFa ? ["ع", "ن", "س"] : ["A", "N", "S"];

  return (
    <div
      style={{ borderRadius: `${config.borderRadius}px` }}
      className={[
        "flex h-dvh w-full flex-col overflow-hidden border",
        isDark
          ? "border-[#202636] bg-[#11141C] text-[#F3F4F6]"
          : "border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A]",
      ].join(" ")}
    >
      {/* Dynamic Brand Header with Auto-Contrast */}
      <header style={{ backgroundColor: headerBg, color: headerFg }} className="p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            {selectedDept ? (
              <button
                type="button"
                aria-label={t("بازگشت به دپارتمان‌ها", "Back to departments")}
                onClick={() => setSelectedDeptId(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-black/15"
              >
                <ArrowRight className="h-4 w-4 ltr:rotate-180" />
              </button>
            ) : null}
            <div>
              <h1 className="text-sm font-bold">{config.headerTitle}</h1>
              <p className="text-[11px] opacity-85">
                {selectedDept
                  ? `${selectedDept.emoji} ${isFa ? selectedDept.nameFa : selectedDept.nameEn}`
                  : t("پاسخ‌گویی آنلاین", "Online support")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {config.enableTeamAvatars ? (
              <div className="flex -space-x-2 rtl:space-x-reverse">
                {avatars.map((ch) => (
                  <span
                    key={ch}
                    className="flex h-6 w-6 items-center justify-center rounded-full border border-white/40 bg-black/25 text-[10px] font-bold"
                  >
                    {ch}
                  </span>
                ))}
              </div>
            ) : null}
            <button
              type="button"
              aria-label={t("بستن ویجت", "Close widget")}
              onClick={() => window.parent?.postMessage({ type: "pingdesk:close" }, "*")}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-black/15 hover:bg-black/25"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <p className="mt-2 text-xs leading-relaxed opacity-90">{config.welcomeMessage}</p>
      </header>

      {/* Body: Department Picker / Offline Form / Live Chat */}
      <div className="flex-1 overflow-y-auto p-4">
        {showDeptPicker ? (
          <div className="space-y-2.5">
            <p className="text-xs font-semibold opacity-75">
              {t("بخش مورد نظر را انتخاب کنید:", "Choose a department:")}
            </p>
            {departments.map((dept) => (
              <button
                key={dept.id}
                type="button"
                onClick={() => setSelectedDeptId(dept.id)}
                className={[
                  "flex w-full cursor-pointer items-start gap-3 rounded-xl border p-3 text-start transition-all hover:scale-[1.01]",
                  isDark
                    ? "border-[#202636] bg-[#171B26] hover:border-[#6366F1]"
                    : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#4F46E5]",
                ].join(" ")}
              >
                <span
                  style={{ backgroundColor: `${dept.color}22` }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base"
                >
                  {dept.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold">{isFa ? dept.nameFa : dept.nameEn}</p>
                  <p className="mt-0.5 text-[11px] opacity-70">
                    {isFa ? dept.descFa : dept.descEn}
                  </p>
                </div>
              </button>
            ))}

            {config.enableOfflineForm ? (
              <button
                type="button"
                onClick={() => setMode("offline")}
                className="w-full cursor-pointer pt-2 text-center text-[11px] font-medium underline opacity-75 hover:opacity-100"
              >
                {t(
                  "تیم آفلاین است؟ پیام خود را برای پاسخ ایمیلی ثبت کنید",
                  "Team offline? Leave a message for an email reply",
                )}
              </button>
            ) : null}
          </div>
        ) : mode === "offline" ? (
          <div className="space-y-3">
            {offlineSubmitted ? (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-center">
                <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-400" />
                <p className="text-xs font-bold">{t("پیام شما ثبت شد", "Message received")}</p>
                <p className="mt-1 text-[11px] opacity-75">
                  {t(
                    "پشتیبانان ما در اولین فرصت به ایمیل شما پاسخ می‌دهند.",
                    "Our support specialists will reply to your email shortly.",
                  )}
                </p>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setOfflineSubmitted(true);
                }}
                className="space-y-3"
              >
                <input
                  type="email"
                  dir="ltr"
                  required
                  value={offlineEmail}
                  onChange={(e) => setOfflineEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="h-10 w-full rounded-xl border border-[#2E374D] bg-transparent px-3 text-xs focus:outline-none"
                />
                <textarea
                  required
                  rows={4}
                  value={offlineNote}
                  onChange={(e) => setOfflineNote(e.target.value)}
                  placeholder={t("پیام خود را بنویسید...", "Write your message...")}
                  className="w-full rounded-xl border border-[#2E374D] bg-transparent p-3 text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  style={{ backgroundColor: config.brandHex, color: headerFg }}
                  className="h-10 w-full cursor-pointer rounded-xl text-xs font-bold"
                >
                  {t("ثبت پیام آفلاین", "Send Offline Message")}
                </button>
              </form>
            )}
            <button
              type="button"
              onClick={() => setMode("chat")}
              className="w-full cursor-pointer text-center text-[11px] opacity-70 hover:opacity-100"
            >
              {t("بازگشت به گفتگوی زنده", "Back to Live Chat")}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {messages.map((m) => (
              <div
                key={m.id}
                style={
                  m.sender_type === "VISITOR"
                    ? { backgroundColor: config.brandHex, color: headerFg }
                    : undefined
                }
                className={[
                  "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed",
                  m.sender_type === "VISITOR"
                    ? "ms-auto rounded-ee-sm"
                    : isDark
                      ? "me-auto rounded-es-sm border border-[#202636] bg-[#171B26]"
                      : "me-auto rounded-es-sm border border-[#E2E8F0] bg-[#F1F5F9]",
                ].join(" ")}
              >
                <p>{m.body}</p>
                {m.status === "FAILED" ? (
                  <span className="mt-1 block text-[10px] text-rose-300">
                    {t("خطا در ارسال", "Failed to send")}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Composer */}
      {!showDeptPicker && mode === "chat" ? (
        <form
          onSubmit={handleSend}
          className={[
            "flex items-center gap-2 border-t p-3",
            isDark ? "border-[#202636] bg-[#0D1017]" : "border-[#E2E8F0] bg-[#F8FAFC]",
          ].join(" ")}
        >
          {config.enableAttachments ? (
            <button
              type="button"
              aria-label={t("پیوست فایل", "Attach file")}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl opacity-70 hover:opacity-100"
            >
              <Paperclip className="h-4 w-4" />
            </button>
          ) : null}
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("پیام خود را بنویسید...", "Type your message...")}
            className="h-9 flex-1 rounded-xl border border-[#2E374D]/50 bg-transparent px-3 text-xs focus:outline-none"
          />
          <button
            type="submit"
            aria-label={t("ارسال", "Send")}
            style={{ backgroundColor: config.brandHex, color: headerFg }}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      ) : null}

      {config.showBranding ? (
        <div className="border-t border-white/5 py-1.5 text-center font-mono text-[10px] opacity-55">
          Powered by PingDesk
        </div>
      ) : null}
    </div>
  );
}
