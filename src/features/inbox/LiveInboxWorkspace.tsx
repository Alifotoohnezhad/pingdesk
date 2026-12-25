"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, Info, PanelLeftClose } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/DataDisplay";
import { Drawer } from "@/components/ui/Overlays";
import {
  ConversationList,
  MessageComposer,
  MessageTimeline,
  PresenceIndicator,
  ReconnectBanner,
  SLAIndicator,
  VisitorContext,
} from "@/features/inbox/InboxComponents";
import type {
  InboxAgent,
  InboxConversation,
  InboxMacro,
  InboxMessage,
} from "@/features/inbox/types";
import type { ConversationPriority, ConversationStatus, Locale } from "@/types/domain";

function getLocalizedAgents(locale: Locale): readonly InboxAgent[] {
  const isFa = locale === "fa";
  return [
    { id: "ag-1", name: isFa ? "علی فتوحی" : "Ali Fotoohi", role: "OWNER", online: true },
    { id: "ag-2", name: isFa ? "نگار رضایی" : "Negar Rezaei", role: "SUPERVISOR", online: true },
    { id: "ag-3", name: isFa ? "سهیل کریمی" : "Soheil Karimi", role: "AGENT", online: false },
  ];
}

function getLocalizedMacros(locale: Locale): readonly InboxMacro[] {
  const isFa = locale === "fa";
  return [
    {
      id: "mac-1",
      shortcut: "salam",
      title: isFa ? "خوش‌آمدگویی سریع" : "Quick Greeting",
      body: isFa
        ? "سلام وقت بخیر 👋 ممنون از تماس شما. همین الآن در حال بررسی موضوع هستم."
        : "Hi there 👋 Thanks for reaching out! I'm looking into this for you right now.",
      scope: "SHARED",
    },
    {
      id: "mac-2",
      shortcut: "install",
      title: isFa ? "لینک راهنمای نصب ویجت" : "Widget Install Guide",
      body: isFa
        ? "برای نصب ویجت فقط کافیست تگ <script> اختصاصی سایت خود را در بخش <head> یا layout قرار دهید."
        : "To install the widget, drop your site's async <script> tag into your root layout or before </body>.",
      scope: "SHARED",
    },
    {
      id: "mac-3",
      shortcut: "resolved",
      title: isFa ? "بستن محترمانه گفتگو" : "Polite Closing",
      body: isFa
        ? "خوشحالیم مشکل برطرف شد! هر زمان سوال دیگری داشتید در خدمتتان هستیم."
        : "Glad everything is resolved! Feel free to reach back out anytime.",
      scope: "PERSONAL",
    },
  ];
}

function getSeedConversations(locale: Locale): readonly InboxConversation[] {
  const isFa = locale === "fa";
  return [
    {
      id: "conv-101",
      visitorName: isFa ? "سارا محمدی" : "Sara Mohammadi",
      visitorEmail: "sara.m@shopdemo.ir",
      visitorPageUrl: "https://shopdemo.ir/checkout?order=4821",
      visitorLocation: isFa ? "تهران، ایران" : "Tehran, IR",
      visitorDevice: "Chrome 132 • Windows",
      departmentId: "billing",
      departmentName: isFa ? "امور مالی و فاکتور" : "Billing & Invoices",
      departmentEmoji: "💳",
      status: "OPEN",
      priority: "HIGH",
      assignedAgentId: "ag-1",
      assignedAgentName: isFa ? "علی فتوحی" : "Ali Fotoohi",
      version: 3,
      unreadCount: 2,
      slaRemainingMinutes: 7,
      lastMessagePreview: isFa
        ? "موقع پرداخت سفارش #4821 کد تخفیفم اعمال نشد و دو بار صفحه رفرش شد."
        : "My promo code didn't apply on checkout for order #4821 and the page reloaded twice.",
      lastMessageAt: isFa ? "۱۴:۱۲" : "14:12",
      tags: isFa ? ["پرداخت", "کد-تخفیف"] : ["billing", "promo-code"],
      activeViewers: [{ name: isFa ? "نگار رضایی" : "Negar Rezaei", typing: false }],
    },
    {
      id: "conv-102",
      visitorName: isFa ? "امیرحسین نادری" : "Amirhossein Naderi",
      visitorEmail: "amir@devstudio.io",
      visitorPageUrl: "https://devstudio.io/docs/nextjs",
      visitorLocation: isFa ? "اصفهان، ایران" : "Isfahan, IR",
      visitorDevice: "Safari 18 • macOS",
      departmentId: "technical",
      departmentName: isFa ? "پشتیبانی فنی و باگ" : "Technical Support",
      departmentEmoji: "🛠️",
      status: "PENDING",
      priority: "NORMAL",
      assignedAgentId: "ag-2",
      assignedAgentName: isFa ? "نگار رضایی" : "Negar Rezaei",
      version: 2,
      unreadCount: 0,
      slaRemainingMinutes: 24,
      lastMessagePreview: isFa
        ? "آیا ویجت در Next.js App Router با CSP سخت‌گیرانه کار می‌کند؟"
        : "Does the embeddable widget work with strict CSP headers in Next.js App Router?",
      lastMessageAt: isFa ? "۱۳:۴۸" : "13:48",
      tags: ["Next.js", "CSP"],
      activeViewers: [],
    },
    {
      id: "conv-103",
      visitorName: isFa ? "مهدی کریمی" : "Mahdi Karimi",
      visitorEmail: "mahdi@academy.ir",
      visitorPageUrl: "https://academy.ir/courses/react-pro",
      visitorLocation: isFa ? "شیراز، ایران" : "Shiraz, IR",
      visitorDevice: "Firefox 134 • Android",
      departmentId: "courses",
      departmentName: isFa ? "مشاوره دوره‌ها و آموزش" : "Courses & Training",
      departmentEmoji: "🎓",
      status: "OPEN",
      priority: "URGENT",
      assignedAgentId: null,
      assignedAgentName: null,
      version: 1,
      unreadCount: 1,
      slaRemainingMinutes: 4,
      lastMessagePreview: isFa
        ? "دسترسی به فصل پنجم دوره بعد از تمدید باز نشده است."
        : "Chapter 5 access is still locked after renewing my course subscription.",
      lastMessageAt: isFa ? "۱۳:۲۰" : "13:20",
      tags: isFa ? ["دوره", "فوری"] : ["course", "urgent"],
      activeViewers: [],
    },
  ];
}

function getSeedMessages(locale: Locale): Record<string, readonly InboxMessage[]> {
  const isFa = locale === "fa";
  return {
    "conv-101": [
      {
        id: "m-1",
        conversationId: "conv-101",
        senderType: "VISITOR",
        senderName: isFa ? "سارا محمدی" : "Sara Mohammadi",
        body: isFa
          ? "سلام وقت بخیر، موقع پرداخت سفارش #۴۸۲۱ کد تخفیفم اعمال نشد و دو بار صفحه رفرش شد."
          : "Hi! My discount code didn't apply during checkout for order #4821 and the page refreshed twice.",
        isInternalNote: false,
        idempotencyKey: "k-1",
        deliveryStatus: "SENT",
        createdAt: isFa ? "۱۴:۰۹" : "14:09",
      },
      {
        id: "m-2",
        conversationId: "conv-101",
        senderType: "SYSTEM",
        senderName: "System",
        body: isFa
          ? "علی فتوحی این مکالمه را به خودش اختصاص داد"
          : "Ali Fotoohi assigned this conversation to themselves",
        isInternalNote: false,
        idempotencyKey: "k-2",
        deliveryStatus: "SENT",
        createdAt: isFa ? "۱۴:۱۰" : "14:10",
      },
      {
        id: "m-3",
        conversationId: "conv-101",
        senderType: "INTERNAL_NOTE",
        senderName: isFa ? "علی فتوحی" : "Ali Fotoohi",
        body: isFa
          ? "@نگار چک کردم، کد SUMMER20 دیشب منقضی شده ولی مبلغی از حسابشون کم نشده. کد جایگزین بفرستم."
          : "@Negar verified — SUMMER20 expired last night and no duplicate charge occurred. Issuing replacement code.",
        isInternalNote: true,
        idempotencyKey: "k-3",
        deliveryStatus: "SENT",
        createdAt: isFa ? "۱۴:۱۱" : "14:11",
      },
      {
        id: "m-4",
        conversationId: "conv-101",
        senderType: "AGENT",
        senderName: isFa ? "علی فتوحی" : "Ali Fotoohi",
        body: isFa
          ? "سلام سارا جان 👋 خیالتون راحت باشه، هیچ مبلغی از حسابتون کم نشده. کد جدید PING25 رو همین الآن براتون فعال کردم که با ۲۵٪ تخفیف خریدتون رو کامل کنید."
          : "Hi Sara 👋 Rest assured, no amount was charged twice. I've activated a fresh code PING25 for 25% off so you can complete your order right away.",
        isInternalNote: false,
        idempotencyKey: "k-4",
        deliveryStatus: "SENT",
        createdAt: isFa ? "۱۴:۱۲" : "14:12",
      },
    ],
    "conv-102": [
      {
        id: "m-21",
        conversationId: "conv-102",
        senderType: "VISITOR",
        senderName: isFa ? "امیرحسین نادری" : "Amirhossein Naderi",
        body: isFa
          ? "آیا ویجت در Next.js App Router با CSP سخت‌گیرانه کار می‌کند؟"
          : "Does the widget work with strict CSP headers in Next.js App Router?",
        isInternalNote: false,
        idempotencyKey: "k-21",
        deliveryStatus: "SENT",
        createdAt: isFa ? "۱۳:۴۵" : "13:45",
      },
      {
        id: "m-22",
        conversationId: "conv-102",
        senderType: "AGENT",
        senderName: isFa ? "نگار رضایی" : "Negar Rezaei",
        body: isFa
          ? "بله! اسکریپت widget.js بدون eval و inline-script کار می‌کند و هدر frame-ancestors اختصاصی برای دامنه شما تنظیم می‌شود."
          : "Yes! widget.js runs with zero eval and enforces a dedicated frame-ancestors header for your registered domains.",
        isInternalNote: false,
        idempotencyKey: "k-22",
        deliveryStatus: "SENT",
        createdAt: isFa ? "۱۳:۴۸" : "13:48",
      },
    ],
    "conv-103": [
      {
        id: "m-31",
        conversationId: "conv-103",
        senderType: "VISITOR",
        senderName: isFa ? "مهدی کریمی" : "Mahdi Karimi",
        body: isFa
          ? "دسترسی به فصل پنجم دوره بعد از تمدید باز نشده است."
          : "Chapter 5 access is still locked after renewing my subscription.",
        isInternalNote: false,
        idempotencyKey: "k-31",
        deliveryStatus: "SENT",
        createdAt: isFa ? "۱۳:۲۰" : "13:20",
      },
    ],
  };
}

export function LiveInboxWorkspace({
  workspaceSlug,
  siteId,
}: {
  readonly workspaceSlug: string;
  readonly siteId: string;
}) {
  const { locale, t, pushToast } = useApp();
  const isFa = locale === "fa";

  const agents = useMemo(() => getLocalizedAgents(locale), [locale]);
  const macros = useMemo(() => getLocalizedMacros(locale), [locale]);
  const seedConvs = useMemo(() => getSeedConversations(locale), [locale]);
  const seedMsgs = useMemo(() => getSeedMessages(locale), [locale]);

  const [convOverrides, setConvOverrides] = useState<Record<string, Partial<InboxConversation>>>(
    {},
  );
  const [extraMessages, setExtraMessages] = useState<Record<string, readonly InboxMessage[]>>({});
  const [selectedId, setSelectedId] = useState<string>("conv-101");
  const [mobileView, setMobileView] = useState<"list" | "chat">("list");
  const [contextDrawerOpen, setContextDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ConversationStatus | "ALL">("ALL");
  const [connectionState, setConnectionState] = useState<"CONNECTED" | "RECONNECTING" | "CONFLICT">(
    "CONNECTED",
  );

  const [listWidth, setListWidth] = useState(310);
  const [contextWidth, setContextWidth] = useState(300);

  const conversations = useMemo(
    () =>
      seedConvs.map((base) => {
        const patch = convOverrides[base.id];
        return patch ? { ...base, ...patch } : base;
      }),
    [seedConvs, convOverrides],
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.visitorName.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q) ||
        c.departmentName.toLowerCase().includes(q)
      );
    });
  }, [conversations, searchQuery, statusFilter]);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? conversations[0] ?? null,
    [conversations, selectedId],
  );

  const activeMessages = useMemo(() => {
    if (!activeConv) return [];
    return [...(seedMsgs[activeConv.id] ?? []), ...(extraMessages[activeConv.id] ?? [])];
  }, [activeConv, seedMsgs, extraMessages]);

  const handleSelectConversation = (id: string) => {
    setSelectedId(id);
    setMobileView("chat");
    setConvOverrides((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? {}), unreadCount: 0 },
    }));
  };

  const handleSendMessage = ({
    content,
    isInternalNote,
    files,
  }: {
    readonly content: string;
    readonly isInternalNote: boolean;
    readonly files: readonly File[];
  }) => {
    if (!activeConv) return;
    const idempotencyKey =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `msg-${Date.now()}`;

    const newMsg: InboxMessage = {
      id: idempotencyKey,
      conversationId: activeConv.id,
      senderType: isInternalNote ? "INTERNAL_NOTE" : "AGENT",
      senderName: isFa ? "علی فتوحی" : "Ali Fotoohi",
      body: content,
      isInternalNote,
      idempotencyKey,
      deliveryStatus: "SENDING",
      createdAt: new Date().toLocaleTimeString(isFa ? "fa-IR" : "en-US", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      attachments: files.map((f, idx) => ({
        id: `${idempotencyKey}-att-${idx}`,
        fileName: f.name,
        mimeType: f.type || "application/octet-stream",
        sizeBytes: f.size,
        scanStatus: "PENDING_SCAN",
      })),
    };

    setExtraMessages((prev) => ({
      ...prev,
      [activeConv.id]: [...(prev[activeConv.id] ?? []), newMsg],
    }));

    window.setTimeout(() => {
      setExtraMessages((prev) => ({
        ...prev,
        [activeConv.id]: (prev[activeConv.id] ?? []).map((m) =>
          m.id === idempotencyKey ? { ...m, deliveryStatus: "SENT" } : m,
        ),
      }));
      if (!isInternalNote) {
        setConvOverrides((prev) => ({
          ...prev,
          [activeConv.id]: {
            ...(prev[activeConv.id] ?? {}),
            lastMessagePreview: content.slice(0, 120),
            lastMessageAt: t("الآن", "Now"),
          },
        }));
      }
    }, 220);
  };

  const handleRetryMessage = (failedMsg: InboxMessage) => {
    setExtraMessages((prev) => ({
      ...prev,
      [failedMsg.conversationId]: (prev[failedMsg.conversationId] ?? []).map((m) =>
        m.idempotencyKey === failedMsg.idempotencyKey ? { ...m, deliveryStatus: "SENT" } : m,
      ),
    }));
    pushToast({
      title: t(
        "پیام با همان Idempotency Key ارسال مجدد شد",
        "Message retried with preserved Idempotency Key",
      ),
      variant: "success",
    });
  };

  const updateActiveConv = (patch: Partial<InboxConversation>, eventNote?: string) => {
    if (!activeConv) return;
    setConvOverrides((prev) => ({
      ...prev,
      [activeConv.id]: {
        ...(prev[activeConv.id] ?? {}),
        ...patch,
        version: activeConv.version + 1,
      },
    }));
    if (eventNote) {
      const evtMsg: InboxMessage = {
        id: `evt-${Date.now()}`,
        conversationId: activeConv.id,
        senderType: "SYSTEM",
        senderName: "System",
        body: eventNote,
        isInternalNote: false,
        idempotencyKey: `evt-${Date.now()}`,
        deliveryStatus: "SENT",
        createdAt: t("الآن", "Now"),
      };
      setExtraMessages((prev) => ({
        ...prev,
        [activeConv.id]: [...(prev[activeConv.id] ?? []), evtMsg],
      }));
    }
  };

  const startResizeLeft = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = listWidth;
    const onMove = (ev: MouseEvent) => {
      const dirFactor = document.documentElement.dir === "rtl" ? -1 : 1;
      const next = Math.max(250, Math.min(440, startW + (ev.clientX - startX) * dirFactor));
      setListWidth(next);
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const startResizeRight = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = contextWidth;
    const onMove = (ev: MouseEvent) => {
      const dirFactor = document.documentElement.dir === "rtl" ? 1 : -1;
      const next = Math.max(260, Math.min(420, startW + (ev.clientX - startX) * dirFactor));
      setContextWidth(next);
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <div
      data-workspace={workspaceSlug}
      data-site={siteId}
      className="flex h-[calc(100dvh-3.5rem)] w-full overflow-hidden bg-[var(--bg-canvas)] lg:h-dvh"
    >
      {/* Panel 1: Conversation List (Desktop resizable, Mobile Master view) */}
      <div
        className={[
          "h-full shrink-0 border-e border-[var(--border-default)]",
          mobileView === "list" ? "w-full md:w-[300px]" : "hidden md:block md:w-[300px]",
        ].join(" ")}
      >
        <div className="hidden h-full xl:block" style={{ width: `${listWidth}px` }}>
          <ConversationList
            conversations={filteredConversations}
            selectedId={activeConv?.id ?? null}
            onSelect={handleSelectConversation}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
          />
        </div>
        <div className="h-full xl:hidden">
          <ConversationList
            conversations={filteredConversations}
            selectedId={activeConv?.id ?? null}
            onSelect={handleSelectConversation}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
          />
        </div>
      </div>

      {/* Desktop Resizable Splitter 1 */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t("تغییر عرض لیست گفتگوها", "Resize conversation list")}
        onMouseDown={startResizeLeft}
        className="hidden w-1 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--primary-border)] xl:block"
      />

      {/* Panel 2: Active Conversation Timeline & Unified Composer (Mobile Detail view) */}
      <section
        className={[
          "min-w-0 flex-1 flex-col bg-[var(--bg-canvas)]",
          mobileView === "chat" ? "flex" : "hidden md:flex",
        ].join(" ")}
      >
        {activeConv ? (
          <>
            <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-default)] bg-[var(--bg-surface)] px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileView("list")}
                  aria-label={t("بازگشت به لیست گفتگوها", "Back to conversations")}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-default)] md:hidden"
                >
                  <ArrowRight className="h-4 w-4 ltr:rotate-180" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="truncate text-sm font-bold text-[var(--text-primary)]">
                      {activeConv.visitorName}
                    </h1>
                    <Badge tone="primary">
                      {activeConv.departmentEmoji} {activeConv.departmentName}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="hidden sm:block">
                  <SLAIndicator minutesRemaining={activeConv.slaRemainingMinutes} />
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="xl:hidden"
                  leftIcon={<Info className="h-3.5 w-3.5" />}
                  onClick={() => setContextDrawerOpen(true)}
                >
                  {t("جزئیات", "Details")}
                </Button>
              </div>
            </header>

            <ReconnectBanner
              state={connectionState}
              onResync={() => {
                setConnectionState("CONNECTED");
                pushToast({
                  title: t(
                    "آخرین وضعیت گفتگو از سرور همگام‌سازی شد",
                    "Conversation resynced with latest server state",
                  ),
                  variant: "success",
                });
              }}
            />

            <PresenceIndicator viewers={activeConv.activeViewers} />

            <MessageTimeline
              messages={activeMessages}
              hasOlder={false}
              onLoadOlder={() =>
                pushToast({
                  title: t("پیام قدیمی‌تری وجود ندارد", "No older messages"),
                  variant: "info",
                })
              }
              onRetryMessage={handleRetryMessage}
            />

            <MessageComposer
              key={activeConv.id}
              conversationId={activeConv.id}
              macros={macros}
              onSend={handleSendMessage}
            />
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-xs text-[var(--text-muted)]">
            <PanelLeftClose className="mb-2 h-8 w-8 opacity-40" />
            {t("یک گفتگو را از لیست انتخاب کنید.", "Select a conversation from the list.")}
          </div>
        )}
      </section>

      {/* Desktop Resizable Splitter 2 */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t("تغییر عرض پنل جزئیات", "Resize visitor context panel")}
        onMouseDown={startResizeRight}
        className="hidden w-1 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--primary-border)] xl:block"
      />

      {/* Panel 3: Visitor Context & Actions */}
      {activeConv ? (
        <>
          <aside
            style={{ width: `${contextWidth}px` }}
            className="hidden h-full shrink-0 border-s border-[var(--border-default)] xl:block"
          >
            <VisitorContext
              conversation={activeConv}
              agents={agents}
              onAssign={(agentId) => {
                const agent = agents.find((a) => a.id === agentId);
                updateActiveConv(
                  { assignedAgentId: agentId, assignedAgentName: agent?.name ?? null },
                  agent
                    ? t(
                        `مکالمه به ${agent.name} تخصیص داده شد`,
                        `Assigned conversation to ${agent.name}`,
                      )
                    : t("تخصیص مکالمه برداشته شد", "Conversation unassigned"),
                );
              }}
              onPriorityChange={(priority: ConversationPriority) =>
                updateActiveConv(
                  { priority },
                  t(`اولویت گفتگو به ${priority} تغییر کرد`, `Priority changed to ${priority}`),
                )
              }
              onStatusChange={(status: ConversationStatus) => {
                const wasResolved = activeConv.status === "RESOLVED" && status === "OPEN";
                updateActiveConv(
                  { status },
                  wasResolved
                    ? t(
                        "گفتگو مجدداً باز شد (CONVERSATION_REOPENED)",
                        "Conversation reopened (CONVERSATION_REOPENED)",
                      )
                    : t(`وضعیت گفتگو به ${status} تغییر یافت`, `Status changed to ${status}`),
                );
              }}
              onSimulateConflict={() => setConnectionState("CONFLICT")}
            />
          </aside>

          <Drawer
            open={contextDrawerOpen}
            onClose={() => setContextDrawerOpen(false)}
            title={t("اطلاعات بازدیدکننده و تنظیمات گفتگو", "Visitor Context & Actions")}
          >
            <VisitorContext
              conversation={activeConv}
              agents={agents}
              onAssign={(agentId) => {
                const agent = agents.find((a) => a.id === agentId);
                updateActiveConv({
                  assignedAgentId: agentId,
                  assignedAgentName: agent?.name ?? null,
                });
              }}
              onPriorityChange={(priority) => updateActiveConv({ priority })}
              onStatusChange={(status) => updateActiveConv({ status })}
              onSimulateConflict={() => {
                setContextDrawerOpen(false);
                setConnectionState("CONFLICT");
              }}
            />
          </Drawer>
        </>
      ) : null}
    </div>
  );
}
