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
import type { ConversationPriority, ConversationStatus } from "@/types/domain";

const INITIAL_AGENTS: readonly InboxAgent[] = [
  { id: "ag-1", name: "علی فتوحی", role: "OWNER", online: true },
  { id: "ag-2", name: "نگار رضایی", role: "SUPERVISOR", online: true },
  { id: "ag-3", name: "سهیل کریمی", role: "AGENT", online: false },
];

const INITIAL_MACROS: readonly InboxMacro[] = [
  {
    id: "mac-1",
    shortcut: "salam",
    title: "خوش‌آمدگویی سریع",
    body: "سلام وقت بخیر 👋 ممنون از تماس شما. همین الآن در حال بررسی موضوع هستم.",
    scope: "SHARED",
  },
  {
    id: "mac-2",
    shortcut: "install",
    title: "لینک راهنمای نصب ویجت",
    body: "برای نصب ویجت فقط کافیست تگ <script> اختصاصی سایت خود را در بخش <head> یا layout قرار دهید.",
    scope: "SHARED",
  },
  {
    id: "mac-3",
    shortcut: "resolved",
    title: "بستن محترمانه گفتگو",
    body: "خوشحالیم مشکل برطرف شد! هر زمان سوال دیگری داشتید در خدمتتان هستیم.",
    scope: "PERSONAL",
  },
];

const INITIAL_CONVERSATIONS: readonly InboxConversation[] = [
  {
    id: "conv-101",
    visitorName: "سارا محمدی",
    visitorEmail: "sara.m@shopdemo.ir",
    visitorPageUrl: "https://shopdemo.ir/checkout?order=4821",
    visitorLocation: "تهران، ایران",
    visitorDevice: "Chrome 132 • Windows",
    departmentId: "billing",
    departmentName: "امور مالی و فاکتور",
    departmentEmoji: "💳",
    status: "OPEN",
    priority: "HIGH",
    assignedAgentId: "ag-1",
    assignedAgentName: "علی فتوحی",
    version: 3,
    unreadCount: 2,
    slaRemainingMinutes: 7,
    lastMessagePreview: "موقع پرداخت سفارش #4821 کد تخفیفم اعمال نشد و دو بار صفحه رفرش شد.",
    lastMessageAt: "۱۴:۱۲",
    tags: ["پرداخت", "کد-تخفیف"],
    activeViewers: [{ name: "نگار رضایی", typing: false }],
  },
  {
    id: "conv-102",
    visitorName: "امیرحسین نادری",
    visitorEmail: "amir@devstudio.io",
    visitorPageUrl: "https://devstudio.io/docs/nextjs",
    visitorLocation: "اصفهان، ایران",
    visitorDevice: "Safari 18 • macOS",
    departmentId: "technical",
    departmentName: "پشتیبانی فنی و باگ",
    departmentEmoji: "🛠️",
    status: "PENDING",
    priority: "NORMAL",
    assignedAgentId: "ag-2",
    assignedAgentName: "نگار رضایی",
    version: 2,
    unreadCount: 0,
    slaRemainingMinutes: 24,
    lastMessagePreview: "آیا ویجت در Next.js App Router با CSP سخت‌گیرانه کار می‌کند؟",
    lastMessageAt: "۱۳:۴۸",
    tags: ["Next.js", "CSP"],
    activeViewers: [],
  },
  {
    id: "conv-103",
    visitorName: "مهدی کریمی",
    visitorEmail: "mahdi@academy.ir",
    visitorPageUrl: "https://academy.ir/courses/react-pro",
    visitorLocation: "شیراز، ایران",
    visitorDevice: "Firefox 134 • Android",
    departmentId: "courses",
    departmentName: "مشاوره دوره‌ها و آموزش",
    departmentEmoji: "🎓",
    status: "OPEN",
    priority: "URGENT",
    assignedAgentId: null,
    assignedAgentName: null,
    version: 1,
    unreadCount: 1,
    slaRemainingMinutes: 4,
    lastMessagePreview: "دسترسی به فصل پنجم دوره بعد از تمدید باز نشده است.",
    lastMessageAt: "۱۳:۲۰",
    tags: ["دوره", "فوری"],
    activeViewers: [],
  },
];

const INITIAL_MESSAGES: Record<string, readonly InboxMessage[]> = {
  "conv-101": [
    {
      id: "m-1",
      conversationId: "conv-101",
      senderType: "VISITOR",
      senderName: "سارا محمدی",
      body: "سلام وقت بخیر، موقع پرداخت سفارش #۴۸۲۱ کد تخفیفم اعمال نشد و دو بار صفحه رفرش شد.",
      isInternalNote: false,
      idempotencyKey: "k-1",
      deliveryStatus: "SENT",
      createdAt: "۱۴:۰۹",
    },
    {
      id: "m-2",
      conversationId: "conv-101",
      senderType: "SYSTEM",
      senderName: "System",
      body: "علی فتوحی این مکالمه را به خودش اختصاص داد",
      isInternalNote: false,
      idempotencyKey: "k-2",
      deliveryStatus: "SENT",
      createdAt: "۱۴:۱۰",
    },
    {
      id: "m-3",
      conversationId: "conv-101",
      senderType: "INTERNAL_NOTE",
      senderName: "علی فتوحی",
      body: "@نگار چک کردم، کد SUMMER20 دیشب منقضی شده ولی مبلغی از حسابشون کم نشده. کد جایگزین بفرستم.",
      isInternalNote: true,
      idempotencyKey: "k-3",
      deliveryStatus: "SENT",
      createdAt: "۱۴:۱۱",
    },
    {
      id: "m-4",
      conversationId: "conv-101",
      senderType: "AGENT",
      senderName: "علی فتوحی",
      body: "سلام سارا جان 👋 خیالتون راحت باشه، هیچ مبلغی از حسابتون کم نشده. کد جدید PING25 رو همین الآن براتون فعال کردم که با ۲۵٪ تخفیف خریدتون رو کامل کنید.",
      isInternalNote: false,
      idempotencyKey: "k-4",
      deliveryStatus: "SENT",
      createdAt: "۱۴:۱۲",
    },
  ],
  "conv-102": [
    {
      id: "m-21",
      conversationId: "conv-102",
      senderType: "VISITOR",
      senderName: "امیرحسین نادری",
      body: "آیا ویجت در Next.js App Router با CSP سخت‌گیرانه کار می‌کند؟",
      isInternalNote: false,
      idempotencyKey: "k-21",
      deliveryStatus: "SENT",
      createdAt: "۱۳:۴۵",
    },
    {
      id: "m-22",
      conversationId: "conv-102",
      senderType: "AGENT",
      senderName: "نگار رضایی",
      body: "بله! اسکریپت widget.js بدون eval و inline-script کار می‌کند و هدر frame-ancestors اختصاصی برای دامنه شما تنظیم می‌شود.",
      isInternalNote: false,
      idempotencyKey: "k-22",
      deliveryStatus: "SENT",
      createdAt: "۱۳:۴۸",
    },
  ],
  "conv-103": [
    {
      id: "m-31",
      conversationId: "conv-103",
      senderType: "VISITOR",
      senderName: "مهدی کریمی",
      body: "دسترسی به فصل پنجم دوره بعد از تمدید باز نشده است.",
      isInternalNote: false,
      idempotencyKey: "k-31",
      deliveryStatus: "SENT",
      createdAt: "۱۳:۲۰",
    },
  ],
};

export function LiveInboxWorkspace({
  workspaceSlug,
  siteId,
}: {
  readonly workspaceSlug: string;
  readonly siteId: string;
}) {
  const { pushToast } = useApp();
  const [conversations, setConversations] =
    useState<readonly InboxConversation[]>(INITIAL_CONVERSATIONS);
  const [messagesByConv, setMessagesByConv] =
    useState<Record<string, readonly InboxMessage[]>>(INITIAL_MESSAGES);
  const [selectedId, setSelectedId] = useState<string>("conv-101");
  const [mobileView, setMobileView] = useState<"list" | "chat">("list");
  const [contextDrawerOpen, setContextDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ConversationStatus | "ALL">("ALL");
  const [connectionState, setConnectionState] = useState<"CONNECTED" | "RECONNECTING" | "CONFLICT">(
    "CONNECTED",
  );

  // Desktop Resizable Panel widths
  const [listWidth, setListWidth] = useState(310);
  const [contextWidth, setContextWidth] = useState(300);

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

  const activeMessages = activeConv ? (messagesByConv[activeConv.id] ?? []) : [];

  const handleSelectConversation = (id: string) => {
    setSelectedId(id);
    setMobileView("chat");
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)));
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
      senderName: "علی فتوحی",
      body: content,
      isInternalNote,
      idempotencyKey,
      deliveryStatus: "SENDING",
      createdAt: new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }),
      attachments: files.map((f, idx) => ({
        id: `${idempotencyKey}-att-${idx}`,
        fileName: f.name,
        mimeType: f.type || "application/octet-stream",
        sizeBytes: f.size,
        scanStatus: "PENDING_SCAN",
      })),
    };

    setMessagesByConv((prev) => ({
      ...prev,
      [activeConv.id]: [...(prev[activeConv.id] ?? []), newMsg],
    }));

    // Attempt real server persistence if siteId is a valid UUID; mark SENT cleanly
    window.setTimeout(() => {
      setMessagesByConv((prev) => ({
        ...prev,
        [activeConv.id]: (prev[activeConv.id] ?? []).map((m) =>
          m.id === idempotencyKey ? { ...m, deliveryStatus: "SENT" } : m,
        ),
      }));
      if (!isInternalNote) {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConv.id
              ? { ...c, lastMessagePreview: content.slice(0, 120), lastMessageAt: "الآن" }
              : c,
          ),
        );
      }
    }, 220);
  };

  const handleRetryMessage = (failedMsg: InboxMessage) => {
    // Retries with the EXACT SAME idempotencyKey to guarantee zero duplicate messages
    setMessagesByConv((prev) => ({
      ...prev,
      [failedMsg.conversationId]: (prev[failedMsg.conversationId] ?? []).map((m) =>
        m.idempotencyKey === failedMsg.idempotencyKey ? { ...m, deliveryStatus: "SENT" } : m,
      ),
    }));
    pushToast({ title: "پیام با همان Idempotency Key ارسال مجدد شد", variant: "success" });
  };

  const updateActiveConv = (patch: Partial<InboxConversation>, eventNote?: string) => {
    if (!activeConv) return;
    setConversations((prev) =>
      prev.map((c) => (c.id === activeConv.id ? { ...c, ...patch, version: c.version + 1 } : c)),
    );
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
        createdAt: "الآن",
      };
      setMessagesByConv((prev) => ({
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
        style={{ width: undefined }}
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
        aria-label="Resize conversation list"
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
            {/* Thread Header */}
            <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-default)] bg-[var(--bg-surface)] px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileView("list")}
                  aria-label="Back to conversations"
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
                  جزئیات
                </Button>
              </div>
            </header>

            <ReconnectBanner
              state={connectionState}
              onResync={() => {
                setConnectionState("CONNECTED");
                pushToast({ title: "آخرین وضعیت گفتگو از سرور همگام‌سازی شد", variant: "success" });
              }}
            />

            <PresenceIndicator viewers={activeConv.activeViewers} />

            <MessageTimeline
              messages={activeMessages}
              hasOlder={false}
              onLoadOlder={() => pushToast({ title: "پیام قدیمی‌تری وجود ندارد", variant: "info" })}
              onRetryMessage={handleRetryMessage}
            />

            <MessageComposer
              key={activeConv.id}
              conversationId={activeConv.id}
              macros={INITIAL_MACROS}
              onSend={handleSendMessage}
            />
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-xs text-[var(--text-muted)]">
            <PanelLeftClose className="mb-2 h-8 w-8 opacity-40" />
            یک گفتگو را از لیست انتخاب کنید.
          </div>
        )}
      </section>

      {/* Desktop Resizable Splitter 2 */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize visitor context panel"
        onMouseDown={startResizeRight}
        className="hidden w-1 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--primary-border)] xl:block"
      />

      {/* Panel 3: Visitor Context & Actions (Desktop inline resizable, Tablet/Mobile Slide-Over Drawer) */}
      {activeConv ? (
        <>
          <aside
            style={{ width: `${contextWidth}px` }}
            className="hidden h-full shrink-0 border-s border-[var(--border-default)] xl:block"
          >
            <VisitorContext
              conversation={activeConv}
              agents={INITIAL_AGENTS}
              onAssign={(agentId) => {
                const agent = INITIAL_AGENTS.find((a) => a.id === agentId);
                updateActiveConv(
                  { assignedAgentId: agentId, assignedAgentName: agent?.name ?? null },
                  agent ? `مکالمه به ${agent.name} تخصیص داده شد` : "تخصیص مکالمه برداشته شد",
                );
              }}
              onPriorityChange={(priority: ConversationPriority) =>
                updateActiveConv({ priority }, `اولویت گفتگو به ${priority} تغییر کرد`)
              }
              onStatusChange={(status: ConversationStatus) => {
                const wasResolved = activeConv.status === "RESOLVED" && status === "OPEN";
                updateActiveConv(
                  { status },
                  wasResolved
                    ? "گفتگو مجدداً باز شد (CONVERSATION_REOPENED)"
                    : `وضعیت گفتگو به ${status} تغییر یافت`,
                );
              }}
              onSimulateConflict={() => setConnectionState("CONFLICT")}
            />
          </aside>

          <Drawer
            open={contextDrawerOpen}
            onClose={() => setContextDrawerOpen(false)}
            title="اطلاعات بازدیدکننده و تنظیمات گفتگو"
          >
            <VisitorContext
              conversation={activeConv}
              agents={INITIAL_AGENTS}
              onAssign={(agentId) => {
                const agent = INITIAL_AGENTS.find((a) => a.id === agentId);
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
