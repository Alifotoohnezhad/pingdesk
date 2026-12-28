"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Paperclip,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { localizeApiError } from "@/lib/errors/localize-api-error";
import { getAttachmentsTemporarilyUnavailableMessage } from "@/lib/security/attachment-messages";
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

const DEMO_SITE_KEY_PRIMARY = "pk_live_demo_site_01";
const DEMO_SITE_KEY_PLACEHOLDER = "pk_live_your_site_key";

function getDefaultConfig(isFa: boolean): WidgetConfigDto {
  return {
    brandHex: "#4F46E5",
    opacity: 100,
    widgetTheme: "dark",
    launcherStyle: "bubble",
    position: "end",
    offsetX: 20,
    offsetY: 20,
    borderRadius: 24,
    headerTitle: isFa ? "پشتیبانی زنده PingDesk" : "PingDesk Live Support",
    welcomeMessage: isFa
      ? "سلام 👋 هر سوالی درباره سفارش، فاکتور یا پشتیبانی فنی دارید همین‌جا بپرسید تا فوراً به کارشناس متصل شوید."
      : "Hi 👋 Ask anything about orders, billing, or technical support and connect instantly with a specialist.",
    enableDeptRouting: false,
    enableOfflineForm: true,
    enableAttachments: true,
    enableTeamAvatars: false,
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

function getDepartmentWelcome(dept: PublicWidgetDepartment | null, isFa: boolean): string {
  if (!dept) {
    return isFa ? "سلام 👋 چطور می‌تونیم امروز کمکتون کنیم؟" : "Hi 👋 How can we help you today?";
  }
  const deptName = isFa ? dept.nameFa : dept.nameEn;
  return isFa
    ? `سلام 👋 به بخش «${deptName}» متصل شدید. پیام خود را بنویسید تا کارشناس همین بخش پاسخ دهد.`
    : `Hi 👋 You are connected to "${deptName}". Send your message and a specialist from this team will assist you.`;
}

function getDemoAutoReply(dept: PublicWidgetDepartment | null, isFa: boolean): string {
  const slug = dept?.slug ?? "general";
  if (slug === "sales") {
    return isFa
      ? "پیام شما در بخش «فروش و مشاوره خرید» دریافت شد. در حالت واقعی این پیام لحظه‌ای به صندوق کارشناسان فروش ارسال می‌شود."
      : "Your message reached Sales & Pre-Purchase. In live mode, sales specialists receive this instantaneously in the Inbox.";
  }
  if (slug === "technical") {
    return isFa
      ? "پیام شما در بخش «پشتیبانی فنی و باگ» ثبت شد. این گفتگو کاملاً مجزا از سایر بخش‌ها برای تیم فنی نمایش داده می‌شود."
      : "Your message reached Technical Support. This thread stays strictly isolated from other departments for your engineering team.";
  }
  if (slug === "billing") {
    return isFa
      ? "پیام شما در بخش «امور مالی و فاکتور» ثبت شد. همکاران مالی در محیط واقعی بلافاصله پاسخ شما را ارسال می‌کنند."
      : "Your message reached Billing & Invoices. In live mode, billing agents reply directly to this isolated thread.";
  }
  return isFa
    ? "پیام شما در پیش‌نمایش تعاملی دریافت شد. پس از ثبت سایت اختصاصی خود، پیام‌ها به‌صورت زنده در پنل پشتیبانی ثبت می‌شوند."
    : "Message received in interactive preview. Once your own site key is connected, messages stream live into your Inbox.";
}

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
  const isDemoPreview = siteKey === DEMO_SITE_KEY_PRIMARY || siteKey === DEMO_SITE_KEY_PLACEHOLDER;

  const [serverConfig, setServerConfig] = useState<WidgetConfigDto | null>(
    initialServerData?.config ?? null,
  );
  const [departments, setDepartments] = useState<readonly PublicWidgetDepartment[]>(
    initialServerData?.departments && initialServerData.departments.length > 0
      ? initialServerData.departments
      : FALLBACK_DEPARTMENTS,
  );
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);
  const [messagesByDept, setMessagesByDept] = useState<
    Readonly<Record<string, readonly WidgetChatMessage[]>>
  >({});
  const [conversationIdByDept, setConversationIdByDept] = useState<
    Readonly<Record<string, string>>
  >({});
  const [text, setText] = useState("");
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
  const [showAttachmentNotice, setShowAttachmentNotice] = useState(false);
  const [standaloneClosed, setStandaloneClosed] = useState(false);

  const lastSeqByDeptRef = useRef<Record<string, number>>({});
  const demoTimersRef = useRef<number[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const attachmentDisabledNotice = getAttachmentsTemporarilyUnavailableMessage(locale);

  const config = serverConfig ?? getDefaultConfig(isFa);
  const selectedDept = departments.find((d) => d.id === selectedDeptId) ?? null;
  const activeDeptKey = selectedDept?.id ?? "__general__";
  const activeConversationId = conversationIdByDept[activeDeptKey] ?? null;
  const activeCustomMessages = messagesByDept[activeDeptKey] ?? [];

  const messages: readonly WidgetChatMessage[] = [
    {
      id: `welcome-${activeDeptKey}`,
      senderType: "AGENT",
      content: getDepartmentWelcome(selectedDept, isFa),
      createdAt: "",
      status: "SENT",
    },
    ...activeCustomMessages,
  ];

  // Auto-scroll chat body when messages change in active department
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [activeDeptKey, activeCustomMessages.length]);

  // Cleanup demo timers on unmount
  useEffect(() => {
    return () => {
      for (const id of demoTimersRef.current) {
        window.clearTimeout(id);
      }
      demoTimersRef.current = [];
    };
  }, []);

  // Fetch published widget config & departments when not provided via SSR (skip for built-in demo key)
  useEffect(() => {
    if (isDemoPreview) return;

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
        // Retain SSR/default config when API is unreachable
      });
    return () => {
      active = false;
    };
  }, [siteKey, initialServerData, isDemoPreview]);

  // Authenticated Server-Sent Events subscription scoped to the active department's conversation
  useEffect(() => {
    if (isDemoPreview || !activeConversationId || !visitorToken || sessionExpired) return;

    const deptKey = activeDeptKey;
    const convId = activeConversationId;
    let cancelled = false;
    let reconnectAttempt = 0;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let activeController: AbortController | null = null;

    const connect = async () => {
      if (cancelled) return;
      activeController = new AbortController();

      try {
        const url = `/api/v1/widget/${encodeURIComponent(siteKey)}/stream?conversationId=${encodeURIComponent(convId)}`;
        const headers: Record<string, string> = {
          Accept: "text/event-stream",
          Authorization: `Bearer ${visitorToken}`,
        };
        const lastSeq = lastSeqByDeptRef.current[deptKey] ?? 0;
        if (lastSeq > 0) {
          headers["Last-Event-ID"] = String(lastSeq);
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
              const currentSeq = lastSeqByDeptRef.current[deptKey] ?? 0;
              if (Number.isFinite(idSeq) && idSeq > currentSeq) {
                lastSeqByDeptRef.current[deptKey] = idSeq;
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
                  const currentSeq = lastSeqByDeptRef.current[deptKey] ?? 0;
                  if (r.seq_number > currentSeq) {
                    lastSeqByDeptRef.current[deptKey] = r.seq_number;
                  }
                }
                if (validRows.length > 0) {
                  setMessagesByDept((prev) => ({
                    ...prev,
                    [deptKey]: mergeIncomingSseMessages(prev[deptKey] ?? [], validRows),
                  }));
                }
              } catch {
                // Ignore malformed SSE payload frame
              }
            } else if (frame.event === "message" && frame.data) {
              try {
                const payload = JSON.parse(frame.data) as { message?: unknown };
                const checked = widgetServerMessageSchema.safeParse(payload.message);
                if (checked.success) {
                  const currentSeq = lastSeqByDeptRef.current[deptKey] ?? 0;
                  if (checked.data.seq_number > currentSeq) {
                    lastSeqByDeptRef.current[deptKey] = checked.data.seq_number;
                  }
                  setMessagesByDept((prev) => ({
                    ...prev,
                    [deptKey]: mergeIncomingSseMessages(prev[deptKey] ?? [], [checked.data]),
                  }));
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
  }, [siteKey, activeDeptKey, activeConversationId, visitorToken, sessionExpired, isDemoPreview]);

  const headerBg = hexWithOpacityToRgba(config.brandHex, config.opacity);
  const headerFg = getAutoContrastForeground(config.brandHex);
  const isDark = config.widgetTheme === "dark";

  const dispatchMessage = async (params: {
    content: string;
    idempotencyKey: string;
    deptKey: string;
    dept: PublicWidgetDepartment | null;
    existingConvId: string | null;
  }) => {
    // Built-in interactive demo key (/install preview only): simulate isolated per-department response
    if (isDemoPreview) {
      const sentTimer = window.setTimeout(() => {
        setMessagesByDept((prev) => ({
          ...prev,
          [params.deptKey]: (prev[params.deptKey] ?? []).map((m) =>
            m.idempotencyKey === params.idempotencyKey ? { ...m, status: "SENT" } : m,
          ),
        }));
      }, 220);
      const replyTimer = window.setTimeout(() => {
        const replyMsg: WidgetChatMessage = {
          id: `demo-reply-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
          senderType: "AGENT",
          content: getDemoAutoReply(params.dept, isFa),
          createdAt: new Date().toISOString(),
          status: "SENT",
        };
        setMessagesByDept((prev) => ({
          ...prev,
          [params.deptKey]: [...(prev[params.deptKey] ?? []), replyMsg],
        }));
      }, 650);
      demoTimersRef.current.push(sentTimer, replyTimer);
      return;
    }

    const result = await submitWidgetMessage({
      siteKey,
      content: params.content,
      idempotencyKey: params.idempotencyKey,
      conversationId: params.existingConvId,
      departmentId: params.dept?.id ?? null,
      visitorToken,
      currentPageUrl: typeof window !== "undefined" ? window.location.href : null,
    });

    if (result.ok) {
      setSessionExpired(false);
      setConversationIdByDept((prev) => ({
        ...prev,
        [params.deptKey]: result.conversationId,
      }));
      if (result.visitorToken) {
        setVisitorToken(result.visitorToken);
      }
      const currentSeq = lastSeqByDeptRef.current[params.deptKey] ?? 0;
      if (result.message.seq_number > currentSeq) {
        lastSeqByDeptRef.current[params.deptKey] = result.message.seq_number;
      }
    } else if (result.statusCode === 401) {
      setSessionExpired(true);
      setVisitorToken(null);
    }

    const localizedResult = result.ok
      ? result
      : {
          ...result,
          errorMessage: localizeApiError({ message: result.errorMessage }, locale, {
            fa: "ارسال پیام ناموفق بود. لطفاً مجدداً تلاش کنید.",
            en: "Failed to send message. Please retry.",
          }),
        };

    setMessagesByDept((prev) => ({
      ...prev,
      [params.deptKey]: applyMessageSendResult(
        prev[params.deptKey] ?? [],
        params.idempotencyKey,
        localizedResult,
      ),
    }));
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    const deptKey = activeDeptKey;
    const dept = selectedDept;
    const existingConvId = activeConversationId;
    const idempotencyKey = generateIdempotencyKey();
    const optimistic = createOptimisticOutgoingMessage({
      content: trimmed,
      idempotencyKey,
    });

    setMessagesByDept((prev) => ({
      ...prev,
      [deptKey]: [...(prev[deptKey] ?? []), optimistic],
    }));
    setText("");

    await dispatchMessage({
      content: trimmed,
      idempotencyKey,
      deptKey,
      dept,
      existingConvId,
    });
  };

  const handleRetry = async (idempotencyKey: string) => {
    const deptKey = activeDeptKey;
    const dept = selectedDept;
    const existingConvId = activeConversationId;
    let targetContent: string | null = null;

    setMessagesByDept((prev) => {
      const retried = markMessageForRetry(prev[deptKey] ?? [], idempotencyKey);
      if (!retried) return prev;
      targetContent = retried.target.content;
      return {
        ...prev,
        [deptKey]: retried.messages,
      };
    });

    if (!targetContent) return;
    await dispatchMessage({
      content: targetContent,
      idempotencyKey,
      deptKey,
      dept,
      existingConvId,
    });
  };

  const handleOfflineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = offlineEmail.trim();
    const trimmedNote = offlineNote.trim();
    if (!trimmedEmail || !trimmedNote || offlineSubmitting) return;

    if (isDemoPreview) {
      setOfflineSubmitted(true);
      setOfflineEmail("");
      setOfflineNote("");
      return;
    }

    setOfflineSubmitting(true);
    setOfflineError(null);

    const deptKey = activeDeptKey;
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
      setConversationIdByDept((prev) => ({
        ...prev,
        [deptKey]: result.conversationId,
      }));
      if (result.visitorToken) setVisitorToken(result.visitorToken);
      setOfflineSubmitted(true);
      setOfflineIdempotencyKey(generateIdempotencyKey());
    } else {
      setOfflineError(
        localizeApiError({ message: result.errorMessage }, locale, {
          fa: "ارسال پیام آفلاین ناموفق بود. لطفاً مجدداً تلاش کنید.",
          en: "Could not submit offline message. Please try again.",
        }),
      );
    }
  };

  const handleClose = () => {
    const isEmbedded = typeof window !== "undefined" && window.self !== window.top;
    if (isEmbedded) {
      window.parent.postMessage({ type: "pingdesk:close" }, "*");
    } else {
      setStandaloneClosed(true);
    }
  };

  if (standaloneClosed) {
    return (
      <div
        className={[
          "flex h-dvh w-full flex-col items-center justify-center gap-5 p-6 text-center",
          isDark ? "bg-[#090B10] text-[#F3F4F6]" : "bg-[#F8FAFC] text-[#0F172A]",
        ].join(" ")}
      >
        <div className="space-y-1.5">
          <p className="text-sm font-bold">{t("ویجت بسته شد", "Widget minimized")}</p>
          <p className="text-xs opacity-70">
            {t(
              "برای باز کردن دوباره پنجره گفتگو روی دکمه شناور زیر کلیک کنید.",
              "Click the floating launcher button below to reopen the chat widget.",
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setStandaloneClosed(false)}
          style={{ backgroundColor: config.brandHex, color: headerFg }}
          className="inline-flex cursor-pointer items-center gap-2.5 rounded-full px-5 py-3 text-xs font-bold shadow-lg transition-transform hover:scale-105"
        >
          <MessageSquare className="h-4 w-4" />
          <span>{t("باز کردن پشتیبانی آنلاین", "Open Live Support")}</span>
        </button>

        <Link
          href="/install"
          className="text-xs font-medium text-[#818CF8] underline-offset-4 hover:underline"
        >
          {t("بازگشت به راهنمای نصب", "Back to Install Guide")}
        </Link>
      </div>
    );
  }

  const showDeptPicker = config.enableDeptRouting && !selectedDept && mode === "chat";
  const headerGradient = `linear-gradient(135deg, ${headerBg} 0%, color-mix(in srgb, ${config.brandHex} 72%, #06b6d4) 100%)`;
  const quickStarterChips = isFa
    ? [
        { emoji: "📦", label: "پیگیری وضعیت سفارش" },
        { emoji: "💳", label: "درخواست فاکتور رسمی" },
        { emoji: "🛠️", label: "راهنمای فنی و نصب" },
      ]
    : [
        { emoji: "📦", label: "Track my order" },
        { emoji: "💳", label: "Billing & invoice help" },
        { emoji: "🛠️", label: "Technical & setup support" },
      ];

  return (
    <div
      style={{ borderRadius: `${config.borderRadius}px` }}
      className={[
        "flex h-dvh w-full flex-col overflow-hidden border shadow-2xl",
        isDark
          ? "border-white/12 bg-[#0D111A] text-[#F3F4F6]"
          : "border-slate-200 bg-white text-[#0F172A]",
      ].join(" ")}
    >
      {/* Glassmorphic Brand Gradient Header with Auto-Contrast */}
      <header
        style={{ background: headerGradient, color: headerFg }}
        className="relative shrink-0 overflow-hidden px-4 pt-4 pb-3.5"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -start-10 h-40 w-40 rounded-full bg-white/20 blur-2xl"
        />
        <div className="relative flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            {selectedDept && config.enableDeptRouting ? (
              <button
                type="button"
                aria-label={t("بازگشت به دپارتمان‌ها", "Back to departments")}
                onClick={() => setSelectedDeptId(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-black/15 transition-colors hover:bg-black/25"
              >
                <ArrowRight className="h-4 w-4 ltr:rotate-180" />
              </button>
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/18 text-sm font-black shadow-sm backdrop-blur-sm">
                P
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-extrabold">{config.headerTitle}</h1>
                {isDemoPreview ? (
                  <span className="shrink-0 rounded-full bg-black/20 px-2 py-0.5 text-[10px] font-semibold">
                    {t("پیش‌نمایش", "Demo")}
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] opacity-90">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_0_3px_rgba(52,211,153,0.3)]" />
                <span>{t("آنلاین • آماده پاسخ‌گویی", "Online • Ready to help")}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label={t("بستن ویجت", "Close widget")}
            onClick={handleClose}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-black/15 transition-colors hover:bg-black/30"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Translucent Department + SLA Meta Pill Bar */}
        <div className="relative mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/18 px-3 py-1.5 text-[11px] backdrop-blur-md">
          <span className="truncate font-semibold">
            {selectedDept
              ? `${selectedDept.emoji} ${isFa ? selectedDept.nameFa : selectedDept.nameEn}`
              : t("💬 پاسخ‌گویی مستقیم و ارجاع هوشمند", "💬 Instant chat & smart routing")}
          </span>
          <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-medium">
            {t("⚡ زیر ۱ دقیقه", "⚡ < 1 min")}
          </span>
        </div>
      </header>

      {/* Body: Department Picker / Offline Form / Live Chat */}
      <div
        ref={scrollRef}
        className={[
          "flex-1 overflow-y-auto p-4",
          isDark
            ? "bg-[radial-gradient(280px_180px_at_50%_0%,rgba(99,102,241,0.08),transparent_70%),#0B0E16]"
            : "bg-gradient-to-b from-slate-50 to-white",
        ].join(" ")}
      >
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
            <div
              className={[
                "rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed",
                isDark
                  ? "border-white/10 bg-white/[0.03] text-slate-300"
                  : "border-slate-200 bg-slate-100/80 text-slate-700",
              ].join(" ")}
            >
              {config.welcomeMessage}
            </div>
            {departments.map((dept) => {
              const deptMsgCount = (messagesByDept[dept.id] ?? []).length;
              return (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => setSelectedDeptId(dept.id)}
                  className={[
                    "group flex w-full cursor-pointer items-center gap-3 rounded-2xl border p-3 text-start transition-all hover:-translate-y-0.5",
                    isDark
                      ? "border-white/10 bg-white/[0.035] hover:border-[#6366F1]/70 hover:bg-[#6366F1]/10"
                      : "border-slate-200 bg-white shadow-xs hover:border-[#4F46E5] hover:bg-indigo-50/40",
                  ].join(" ")}
                >
                  <span
                    style={{
                      backgroundColor: `${dept.color}22`,
                      borderColor: `${dept.color}44`,
                    }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-lg"
                  >
                    {dept.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-extrabold">{isFa ? dept.nameFa : dept.nameEn}</p>
                      {deptMsgCount > 0 ? (
                        <span className="rounded-full bg-[#4F46E5]/20 px-2 py-0.5 text-[10px] font-semibold text-[#818CF8]">
                          {deptMsgCount}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[11px] opacity-70">
                      {isFa ? dept.descFa : dept.descEn}
                    </p>
                  </div>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/5 text-xs opacity-60 transition-transform group-hover:opacity-100">
                    <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                  </span>
                </button>
              );
            })}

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
              <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-center">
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
                  <p
                    role="alert"
                    className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-300"
                  >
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
          <div className="flex flex-col gap-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={[
                  "flex flex-col gap-1",
                  m.senderType === "VISITOR" ? "items-end" : "items-start",
                ].join(" ")}
              >
                <span className="px-1.5 text-[10px] opacity-60">
                  {m.senderType === "VISITOR"
                    ? t("شما", "You")
                    : t("تیم پشتیبانی PingDesk", "PingDesk Support")}
                </span>
                <div
                  style={
                    m.senderType === "VISITOR"
                      ? { backgroundColor: config.brandHex, color: headerFg }
                      : undefined
                  }
                  className={[
                    "max-w-[86%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs",
                    m.senderType === "VISITOR"
                      ? "rounded-ee-sm shadow-md"
                      : isDark
                        ? "rounded-es-sm border border-white/8 bg-[#161C2C] text-slate-100"
                        : "rounded-es-sm border border-slate-200 bg-slate-100 text-slate-900",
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
                        <div className="flex flex-col items-end gap-1 text-rose-200">
                          <div className="flex flex-wrap items-center justify-end gap-2">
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
                          {m.errorMessage ? (
                            <span className="text-[10px] leading-snug opacity-90">
                              {m.errorMessage}
                            </span>
                          ) : null}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
            ))}

            {/* Quick Starter Chips on fresh Direct Chat */}
            {messages.length <= 1 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {quickStarterChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setText(chip.label)}
                    style={{
                      borderColor: `${config.brandHex}66`,
                      backgroundColor: `${config.brandHex}18`,
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-all hover:opacity-90"
                  >
                    <span>{chip.emoji}</span>
                    <span>{chip.label}</span>
                  </button>
                ))}
              </div>
            ) : null}

            {config.enableOfflineForm && messages.length <= 1 ? (
              <button
                type="button"
                onClick={() => setMode("offline")}
                className="pt-1 text-start text-[11px] font-medium underline opacity-65 hover:opacity-100"
              >
                {t(
                  "می‌خواهید پاسخ به ایمیلتان ارسال شود؟ ثبت پیام آفلاین",
                  "Prefer an email reply? Leave an offline message",
                )}
              </button>
            ) : null}
          </div>
        )}
      </div>

      {/* Floating Pill Composer with RTL-Flipped Send Arrow */}
      {!showDeptPicker && mode === "chat" ? (
        <div
          className={[
            "shrink-0 border-t px-3 pt-2.5 pb-2",
            isDark ? "border-white/10 bg-[#0D111A]" : "border-slate-200 bg-white",
          ].join(" ")}
        >
          {showAttachmentNotice ? (
            <div
              role="status"
              className={[
                "mb-2 flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-[11px]",
                isDark
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                  : "border-amber-300 bg-amber-50 text-amber-900",
              ].join(" ")}
            >
              <span>{attachmentDisabledNotice}</span>
              <button
                type="button"
                aria-label={t("بستن اعلان", "Dismiss notice")}
                onClick={() => setShowAttachmentNotice(false)}
                className="shrink-0 cursor-pointer opacity-75 hover:opacity-100"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ) : null}
          <form
            onSubmit={handleSend}
            className={[
              "flex items-center gap-1.5 rounded-2xl border px-2 py-1.5 transition-colors",
              isDark
                ? "border-white/12 bg-[#141926] focus-within:border-[#6366F1]"
                : "border-slate-300 bg-slate-50 focus-within:border-[#4F46E5]",
            ].join(" ")}
          >
            {config.enableAttachments ? (
              <button
                type="button"
                aria-disabled="true"
                title={attachmentDisabledNotice}
                aria-label={attachmentDisabledNotice}
                onClick={() => setShowAttachmentNotice(true)}
                className="flex h-8 w-8 shrink-0 cursor-not-allowed items-center justify-center rounded-xl opacity-45 hover:opacity-70"
              >
                <Paperclip className="h-4 w-4" />
              </button>
            ) : null}
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("پیام خود را بنویسید...", "Type your message...")}
              className="h-8 flex-1 bg-transparent px-2 text-xs focus:outline-none"
            />
            <button
              type="submit"
              aria-label={t("ارسال", "Send")}
              style={{ backgroundColor: config.brandHex, color: headerFg }}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl shadow-sm transition-transform hover:scale-105"
            >
              <Send className="h-3.5 w-3.5 rtl:-scale-x-100" />
            </button>
          </form>
        </div>
      ) : null}

      {config.showBranding ? (
        <div
          className={[
            "py-1.5 text-center text-[10px] opacity-55",
            isDark ? "bg-[#0D111A]" : "bg-white",
          ].join(" ")}
        >
          {t("قدرت‌گرفته از PingDesk • ارتباط رمزنگاری‌شده", "Powered by PingDesk • Encrypted")}
        </div>
      ) : null}
    </div>
  );
}
