"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  Paperclip,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { getAutoContrastForeground, hexWithOpacityToRgba } from "@/lib/utils/color";
import type { PublicWidgetDepartment, WidgetServerData } from "@/lib/data/server-loaders";
import type { WidgetConfigDto } from "@/lib/validation/schemas";
import {
  applyMessageSendResult,
  createOptimisticOutgoingMessage,
  markMessageForRetry,
  mergeIncomingSseMessages,
  parseSseFrames,
  submitWidgetMessage,
  widgetServerMessageSchema,
  type WidgetChatMessage,
} from "./widget-client";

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

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  const hex = Date.now().toString(16).padStart(12, "0").slice(-12);
  return `00000000-0000-4000-8000-${hex}`;
}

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
  const [customMessages, setCustomMessages] = useState<readonly WidgetChatMessage[]>([]);
  const [text, setText] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [visitorToken, setVisitorToken] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [offlineSubmitted, setOfflineSubmitted] = useState(false);
  const [offlineSubmitting, setOfflineSubmitting] = useState(false);
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const [offlineEmail, setOfflineEmail] = useState("");
  const [offlineNote, setOfflineNote] = useState("");
  const [offlineIdempotencyKey, setOfflineIdempotencyKey] = useState<string>(() =>
    generateIdempotencyKey(),
  );
  const [mode, setMode] = useState<"chat" | "offline">("chat");

  const lastSeqRef = useRef<number>(0);

  const config = serverConfig ?? getDefaultConfig(isFa);
  const selectedDept = departments.find((d) => d.id === selectedDeptId) ?? null;

  const messages: readonly WidgetChatMessage[] = [
    {
      id: "welcome",
      senderType: "AGENT",
      content: t("سلام 👋 چطور می‌تونیم امروز کمکتون کنیم؟", "Hi 👋 How can we help you today?"),
      createdAt: "",
      status: "SENT",
    },
    ...customMessages,
  ];

  // Fetch published widget config & departments when not provided via SSR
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
                slug: d.id,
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
        // Retain SSR/default preview config when API is unreachable
      });
    return () => {
      active = false;
    };
  }, [siteKey, initialServerData]);

  // Authenticated Server-Sent Events subscription with Last-Event-ID reconnection
  useEffect(() => {
    if (!conversationId || !visitorToken || sessionExpired) return;

    let cancelled = false;
    let reconnectAttempt = 0;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let activeController: AbortController | null = null;

    const connect = async () => {
      if (cancelled) return;
      activeController = new AbortController();

      try {
        const url = `/api/v1/widget/${encodeURIComponent(siteKey)}/stream?conversationId=${encodeURIComponent(conversationId)}`;
        const headers: Record<string, string> = {
          Accept: "text/event-stream",
          Authorization: `Bearer ${visitorToken}`,
        };
        if (lastSeqRef.current > 0) {
          headers["Last-Event-ID"] = String(lastSeqRef.current);
        }

        const res = await fetch(url, {
          method: "GET",
          headers,
          cache: "no-store",
          signal: activeController.signal,
        });

        if (res.status === 401 || res.status === 403) {
          if (!cancelled) {
            setSessionExpired(true);
            setVisitorToken(null);
          }
          return;
        }

        if (!res.ok || !res.body) {
          throw new Error(`SSE HTTP ${res.status}`);
        }

        reconnectAttempt = 0;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const parsed = parseSseFrames(buffer);
          buffer = parsed.remainder;

          for (const frame of parsed.frames) {
            if (frame.id) {
              const idSeq = Number.parseInt(frame.id, 10);
              if (Number.isFinite(idSeq) && idSeq > lastSeqRef.current) {
                lastSeqRef.current = idSeq;
              }
            }

            if (frame.event === "session_expired") {
              setSessionExpired(true);
              setVisitorToken(null);
              return;
            }

            if (frame.event === "snapshot" && frame.data) {
              try {
                const payload = JSON.parse(frame.data) as { messages?: unknown[] };
                const validRows = (Array.isArray(payload.messages) ? payload.messages : [])
                  .map((item) => widgetServerMessageSchema.safeParse(item))
                  .filter((r) => r.success)
                  .map((r) => r.data);

                for (const r of validRows) {
                  if (r.seq_number > lastSeqRef.current) lastSeqRef.current = r.seq_number;
                }
                if (validRows.length > 0) {
                  setCustomMessages((prev) => mergeIncomingSseMessages(prev, validRows));
                }
              } catch {
                // Ignore malformed SSE payload frame
              }
            } else if (frame.event === "message" && frame.data) {
              try {
                const payload = JSON.parse(frame.data) as { message?: unknown };
                const checked = widgetServerMessageSchema.safeParse(payload.message);
                if (checked.success) {
                  if (checked.data.seq_number > lastSeqRef.current) {
                    lastSeqRef.current = checked.data.seq_number;
                  }
                  setCustomMessages((prev) => mergeIncomingSseMessages(prev, [checked.data]));
                }
              } catch {
                // Ignore malformed SSE payload frame
              }
            }
          }
        }
      } catch {
        // Will schedule bounded reconnect unless cancelled
      }

      if (!cancelled && reconnectAttempt < 12) {
        reconnectAttempt += 1;
        const baseDelayMs = Math.min(
          15_000,
          1_000 * Math.pow(2, Math.min(reconnectAttempt - 1, 4)),
        );
        const jitterMs = Math.floor(Math.random() * Math.min(1_000, baseDelayMs * 0.25));
        reconnectTimer = setTimeout(() => {
          void connect();
        }, baseDelayMs + jitterMs);
      }
    };

    void connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      activeController?.abort();
    };
  }, [siteKey, conversationId, visitorToken, sessionExpired]);

  const headerBg = hexWithOpacityToRgba(config.brandHex, config.opacity);
  const headerFg = getAutoContrastForeground(config.brandHex);
  const isDark = config.widgetTheme === "dark";

  const dispatchMessage = useCallback(
    async (params: { content: string; idempotencyKey: string }) => {
      const result = await submitWidgetMessage({
        siteKey,
        content: params.content,
        idempotencyKey: params.idempotencyKey,
        conversationId,
        departmentId: selectedDept?.id ?? null,
        visitorToken,
        currentPageUrl: typeof window !== "undefined" ? window.location.href : null,
      });

      if (result.ok) {
        setSessionExpired(false);
        setConversationId(result.conversationId);
        if (result.visitorToken) {
          setVisitorToken(result.visitorToken);
        }
        if (result.message.seq_number > lastSeqRef.current) {
          lastSeqRef.current = result.message.seq_number;
        }
      } else if (result.statusCode === 401) {
        setSessionExpired(true);
        setVisitorToken(null);
      }

      setCustomMessages((prev) => applyMessageSendResult(prev, params.idempotencyKey, result));
    },
    [siteKey, conversationId, selectedDept?.id, visitorToken],
  );

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    const idempotencyKey = generateIdempotencyKey();
    const optimistic = createOptimisticOutgoingMessage({
      content: trimmed,
      idempotencyKey,
    });

    setCustomMessages((prev) => [...prev, optimistic]);
    setText("");

    await dispatchMessage({ content: trimmed, idempotencyKey });
  };

  const handleRetry = async (idempotencyKey: string) => {
    let targetContent: string | null = null;
    setCustomMessages((prev) => {
      const retried = markMessageForRetry(prev, idempotencyKey);
      if (!retried) return prev;
      targetContent = retried.target.content;
      return retried.messages;
    });

    if (!targetContent) return;
    await dispatchMessage({ content: targetContent, idempotencyKey });
  };

  const handleOfflineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = offlineEmail.trim();
    const trimmedNote = offlineNote.trim();
    if (!trimmedEmail || !trimmedNote || offlineSubmitting) return;

    setOfflineSubmitting(true);
    setOfflineError(null);

    const result = await submitWidgetMessage({
      siteKey,
      content: trimmedNote,
      idempotencyKey: offlineIdempotencyKey,
      departmentId: selectedDept?.id ?? null,
      visitorToken,
      visitorEmail: trimmedEmail,
      currentPageUrl: typeof window !== "undefined" ? window.location.href : null,
    });

    setOfflineSubmitting(false);
    if (result.ok) {
      setConversationId(result.conversationId);
      if (result.visitorToken) setVisitorToken(result.visitorToken);
      setOfflineSubmitted(true);
      setOfflineIdempotencyKey(generateIdempotencyKey());
    } else {
      setOfflineError(
        t(
          "ارسال پیام آفلاین ناموفق بود. لطفاً مجدداً تلاش کنید.",
          "Could not submit offline message. Please try again.",
        ),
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
        {sessionExpired ? (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-300">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {t(
                "نشست گفتگوی شما منقضی شده است. با ارسال پیام جدید، نشست تازه‌ای ایجاد می‌شود.",
                "Your chat session expired. Send a new message to start a fresh session.",
              )}
            </span>
          </div>
        ) : null}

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
              <form onSubmit={handleOfflineSubmit} className="space-y-3">
                {offlineError ? (
                  <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-300">
                    {offlineError}
                  </p>
                ) : null}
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
                  disabled={offlineSubmitting}
                  style={{ backgroundColor: config.brandHex, color: headerFg }}
                  className="h-10 w-full cursor-pointer rounded-xl text-xs font-bold disabled:opacity-60"
                >
                  {offlineSubmitting
                    ? t("در حال ارسال...", "Submitting...")
                    : t("ثبت پیام آفلاین", "Send Offline Message")}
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
                  m.senderType === "VISITOR"
                    ? { backgroundColor: config.brandHex, color: headerFg }
                    : undefined
                }
                className={[
                  "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed",
                  m.senderType === "VISITOR"
                    ? "ms-auto rounded-ee-sm"
                    : isDark
                      ? "me-auto rounded-es-sm border border-[#202636] bg-[#171B26]"
                      : "me-auto rounded-es-sm border border-[#E2E8F0] bg-[#F1F5F9]",
                ].join(" ")}
              >
                <p className="whitespace-pre-wrap break-words">{m.content}</p>
                {m.senderType === "VISITOR" ? (
                  <div className="mt-1.5 flex items-center justify-end gap-2 text-[10px]">
                    {m.status === "SENDING" ? (
                      <span className="inline-flex items-center gap-1 opacity-80">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        {t("در حال ارسال...", "Sending...")}
                      </span>
                    ) : m.status === "SENT" ? (
                      <span className="inline-flex items-center gap-1 opacity-80">
                        <Check className="h-3 w-3" />
                        {t("ارسال شد", "Sent")}
                      </span>
                    ) : (
                      <div className="flex items-center gap-2 text-rose-200">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <AlertCircle className="h-3 w-3" />
                          {t("ارسال ناموفق", "Failed")}
                        </span>
                        {m.idempotencyKey ? (
                          <button
                            type="button"
                            onClick={() => void handleRetry(m.idempotencyKey!)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-black/25 px-2 py-0.5 font-semibold hover:bg-black/40"
                          >
                            <RotateCcw className="h-2.5 w-2.5" />
                            {t("تلاش مجدد", "Retry")}
                          </button>
                        ) : null}
                      </div>
                    )}
                  </div>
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
