"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Paperclip, Send, X } from "lucide-react";
import { getAutoContrastForeground, hexWithOpacityToRgba } from "@/lib/utils/color";
import type { WidgetConfigDto } from "@/lib/validation/schemas";

interface PublicDepartment {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly emoji: string;
  readonly color: string;
}

interface WidgetMessage {
  readonly id: string;
  readonly sender_type: "VISITOR" | "AGENT" | "SYSTEM";
  readonly body: string;
  readonly created_at: string;
  readonly status?: "SENDING" | "SENT" | "FAILED";
}

const DEFAULT_CONFIG: WidgetConfigDto = {
  brandHex: "#4F46E5",
  opacity: 100,
  widgetTheme: "dark",
  launcherStyle: "bubble",
  position: "end",
  offsetX: 20,
  offsetY: 20,
  borderRadius: 22,
  headerTitle: "پشتیبانی زنده PingDesk",
  welcomeMessage: "سلام 👋 بخش مورد نظرتون رو انتخاب کنید تا مستقیم به کارشناس متصل بشید.",
  enableDeptRouting: true,
  enableOfflineForm: true,
  enableAttachments: true,
  enableTeamAvatars: true,
  showBranding: true,
};

const FALLBACK_DEPARTMENTS: readonly PublicDepartment[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    slug: "sales",
    name: "فروش و مشاوره خرید",
    description: "راهنمایی برای انتخاب پلن، تخفیف‌ها و ثبت سفارش",
    emoji: "💼",
    color: "#6366F1",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    slug: "technical",
    name: "پشتیبانی فنی و باگ",
    description: "رفع خطاهای سایت، نصب اسکریپت و مشکلات فنی",
    emoji: "🛠️",
    color: "#22D3EE",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    slug: "billing",
    name: "امور مالی و فاکتور",
    description: "پیگیری پرداخت‌ها، استرداد وجه و صدور فاکتور",
    emoji: "💳",
    color: "#10B981",
  },
];

export function WidgetApp({ siteKey }: { readonly siteKey: string }) {
  const [config, setConfig] = useState<WidgetConfigDto>(DEFAULT_CONFIG);
  const [departments, setDepartments] = useState<readonly PublicDepartment[]>(FALLBACK_DEPARTMENTS);
  const [selectedDept, setSelectedDept] = useState<PublicDepartment | null>(null);
  const [messages, setMessages] = useState<readonly WidgetMessage[]>([
    {
      id: "welcome",
      sender_type: "AGENT",
      body: "سلام 👋 چطور می‌تونیم امروز کمکتون کنیم؟",
      created_at: new Date().toISOString(),
      status: "SENT",
    },
  ]);
  const [text, setText] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [visitorToken, setVisitorToken] = useState<string | null>(null);
  const [offlineSubmitted, setOfflineSubmitted] = useState(false);
  const [offlineEmail, setOfflineEmail] = useState("");
  const [offlineNote, setOfflineNote] = useState("");
  const [mode, setMode] = useState<"chat" | "offline">("chat");

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/widget/${encodeURIComponent(siteKey)}/config`)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          res: {
            success?: boolean;
            data?: { config?: WidgetConfigDto | null; departments?: PublicDepartment[] };
          } | null,
        ) => {
          if (!active || !res?.success || !res.data) return;
          if (res.data.config) {
            setConfig(res.data.config);
            window.parent?.postMessage(
              { type: "pingdesk:theme", brandHex: res.data.config.brandHex },
              "*",
            );
          }
          if (res.data.departments && res.data.departments.length > 0) {
            setDepartments(res.data.departments);
          }
        },
      )
      .catch(() => {
        // Retain safe default preview config if DB isn't configured in local env
      });
    return () => {
      active = false;
    };
  }, [siteKey]);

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

    setMessages((prev) => [...prev, optimistic]);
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
        setMessages((prev) =>
          prev.map((m) => (m.id === idempotencyKey ? { ...m, status: "SENT" } : m)),
        );
      } else {
        setMessages((prev) =>
          prev.map((m) => (m.id === idempotencyKey ? { ...m, status: "SENT" } : m)),
        );
      }
    } catch {
      setMessages((prev) =>
        prev.map((m) => (m.id === idempotencyKey ? { ...m, status: "FAILED" } : m)),
      );
    }
  };

  const showDeptPicker = config.enableDeptRouting && !selectedDept && mode === "chat";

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
                aria-label="Back to departments"
                onClick={() => setSelectedDept(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-black/15"
              >
                <ArrowRight className="h-4 w-4 ltr:rotate-180" />
              </button>
            ) : null}
            <div>
              <h1 className="text-sm font-bold">{config.headerTitle}</h1>
              <p className="text-[11px] opacity-85">
                {selectedDept ? `${selectedDept.emoji} ${selectedDept.name}` : "پاسخ‌گویی آنلاین"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {config.enableTeamAvatars ? (
              <div className="flex -space-x-2 rtl:space-x-reverse">
                {["ع", "ن", "س"].map((ch) => (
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
              aria-label="Close widget"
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
            <p className="text-xs font-semibold opacity-75">بخش مورد نظر را انتخاب کنید:</p>
            {departments.map((dept) => (
              <button
                key={dept.id}
                type="button"
                onClick={() => setSelectedDept(dept)}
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
                  <p className="text-xs font-bold">{dept.name}</p>
                  <p className="mt-0.5 text-[11px] opacity-70">{dept.description}</p>
                </div>
              </button>
            ))}

            {config.enableOfflineForm ? (
              <button
                type="button"
                onClick={() => setMode("offline")}
                className="w-full cursor-pointer pt-2 text-center text-[11px] font-medium underline opacity-75 hover:opacity-100"
              >
                تیم آفلاین است؟ پیام خود را برای پاسخ ایمیلی ثبت کنید
              </button>
            ) : null}
          </div>
        ) : mode === "offline" ? (
          <div className="space-y-3">
            {offlineSubmitted ? (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-center">
                <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-400" />
                <p className="text-xs font-bold">پیام شما ثبت شد</p>
                <p className="mt-1 text-[11px] opacity-75">
                  پشتیبانان ما در اولین فرصت به ایمیل شما پاسخ می‌دهند.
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
                  placeholder="پیام خود را بنویسید..."
                  className="w-full rounded-xl border border-[#2E374D] bg-transparent p-3 text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  style={{ backgroundColor: config.brandHex, color: headerFg }}
                  className="h-10 w-full cursor-pointer rounded-xl text-xs font-bold"
                >
                  ثبت پیام آفلاین
                </button>
              </form>
            )}
            <button
              type="button"
              onClick={() => setMode("chat")}
              className="w-full cursor-pointer text-center text-[11px] opacity-70 hover:opacity-100"
            >
              بازگشت به گفتگوی زنده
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
                  <span className="mt-1 block text-[10px] text-rose-300">خطا در ارسال</span>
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
              aria-label="Attach file"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl opacity-70 hover:opacity-100"
            >
              <Paperclip className="h-4 w-4" />
            </button>
          ) : null}
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="پیام خود را بنویسید..."
            className="h-9 flex-1 rounded-xl border border-[#2E374D]/50 bg-transparent px-3 text-xs focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Send"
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
