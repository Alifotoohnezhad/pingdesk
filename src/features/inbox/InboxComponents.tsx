"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCheck,
  Clock,
  Eye,
  FileText,
  Globe,
  Laptop,
  Lock,
  Paperclip,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Tag,
  WifiOff,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { useDismissOnOutside } from "@/hooks/useClickOutside";
import { Avatar, Badge } from "@/components/ui/DataDisplay";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { getAttachmentsTemporarilyUnavailableMessage } from "@/lib/security/attachment-messages";
import {
  clearDraftFromStorage,
  loadDraftFromStorage,
  mergeDraftByTimestamp,
  persistAndBroadcastDraft,
  type ConversationDraft,
} from "@/lib/utils/draft-store";
import type { ConversationPriority, ConversationStatus } from "@/types/domain";
import type {
  InboxAgent,
  InboxAttachment,
  InboxConversation,
  InboxMacro,
  InboxMessage,
} from "@/features/inbox/types";

function getStatusLabel(status: ConversationStatus, isFa: boolean): string {
  const map: Record<ConversationStatus, [string, string]> = {
    OPEN: ["باز", "Open"],
    PENDING: ["در انتظار", "Pending"],
    RESOLVED: ["حل‌شده", "Resolved"],
    ARCHIVED: ["آرشیو", "Archived"],
  };
  return isFa ? map[status][0] : map[status][1];
}

function getPriorityMeta(
  priority: ConversationPriority,
  isFa: boolean,
): { readonly label: string; readonly tone: "neutral" | "info" | "warning" | "danger" } {
  const map: Record<
    ConversationPriority,
    {
      readonly fa: string;
      readonly en: string;
      readonly tone: "neutral" | "info" | "warning" | "danger";
    }
  > = {
    LOW: { fa: "کم", en: "Low", tone: "neutral" },
    NORMAL: { fa: "عادی", en: "Normal", tone: "info" },
    HIGH: { fa: "بالا", en: "High", tone: "warning" },
    URGENT: { fa: "فوری", en: "Urgent", tone: "danger" },
  };
  const m = map[priority];
  return { label: isFa ? m.fa : m.en, tone: m.tone };
}

/* 1. SLAIndicator */
export function SLAIndicator({ minutesRemaining }: { readonly minutesRemaining: number }) {
  const { t } = useApp();
  if (minutesRemaining <= 0) {
    return (
      <Badge tone="danger" dot>
        <Clock className="h-3 w-3" />
        {t("نقض SLA", "SLA Breached")}
      </Badge>
    );
  }
  if (minutesRemaining <= 10) {
    return (
      <Badge tone="warning" dot>
        <Clock className="h-3 w-3" />
        {t(`${minutesRemaining} دقیقه تا SLA`, `${minutesRemaining}m to SLA`)}
      </Badge>
    );
  }
  return (
    <Badge tone="success">
      <Clock className="h-3 w-3" />
      {t(`SLA ایمن (${minutesRemaining}m)`, `SLA Safe (${minutesRemaining}m)`)}
    </Badge>
  );
}

/* 2. PresenceIndicator (Advisory ONLY — never claims hard lock) */
export function PresenceIndicator({
  viewers,
}: {
  readonly viewers: readonly { readonly name: string; readonly typing: boolean }[];
}) {
  const { locale, t } = useApp();
  if (viewers.length === 0) return null;
  const sep = locale === "fa" ? "، " : ", ";
  const typingNames = viewers.filter((v) => v.typing).map((v) => v.name);
  const viewerNames = viewers.map((v) => v.name);

  return (
    <div
      role="status"
      className="flex items-center justify-between gap-2 border-b border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-2 text-xs text-[var(--warning-fg)]"
    >
      <span className="flex items-center gap-2">
        <Eye className="h-3.5 w-3.5 shrink-0" />
        <span>
          {typingNames.length > 0
            ? t(
                `${typingNames.join(sep)} در حال نوشتن پاسخ است (هشدار هم‌زمانی — قفل قطعی نیست)`,
                `${typingNames.join(sep)} is typing a reply (advisory presence — not a hard lock)`,
              )
            : t(
                `${viewerNames.join(sep)} نیز این گفتگو را مشاهده می‌کند`,
                `${viewerNames.join(sep)} is also viewing this conversation`,
              )}
        </span>
      </span>
      <span className="font-mono text-[10px] opacity-80">Presence</span>
    </div>
  );
}

/* 3. ReconnectBanner */
export function ReconnectBanner({
  state,
  onResync,
}: {
  readonly state: "CONNECTED" | "RECONNECTING" | "CONFLICT";
  readonly onResync: () => void;
}) {
  const { t } = useApp();
  if (state === "CONNECTED") return null;

  return (
    <div
      role="alert"
      className={[
        "flex items-center justify-between gap-3 border-b px-4 py-2 text-xs",
        state === "CONFLICT"
          ? "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-fg)]"
          : "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]",
      ].join(" ")}
    >
      <span className="flex items-center gap-2">
        {state === "CONFLICT" ? (
          <AlertTriangle className="h-4 w-4 shrink-0" />
        ) : (
          <WifiOff className="h-4 w-4 shrink-0" />
        )}
        <span>
          {state === "CONFLICT"
            ? t(
                "این گفتگو توسط همکار دیگری تغییر داده شد (409 Conflict). آخرین وضعیت همگام‌سازی شود.",
                "Another teammate modified this conversation (409 Conflict). Resync to load the latest state.",
              )
            : t(
                "اتصال Realtime قطع شده است. در حال تلاش مجدد برای اتصال...",
                "Realtime connection lost. Attempting to reconnect...",
              )}
        </span>
      </span>
      <Button
        size="sm"
        variant="secondary"
        leftIcon={<RefreshCw className="h-3 w-3" />}
        onClick={onResync}
      >
        {t("همگام‌سازی", "Resync")}
      </Button>
    </div>
  );
}

/* 4. ConversationItem */
export function ConversationItem({
  conversation,
  active,
  onSelect,
}: {
  readonly conversation: InboxConversation;
  readonly active: boolean;
  readonly onSelect: () => void;
}) {
  const { locale, t } = useApp();
  const isFa = locale === "fa";
  const prio = getPriorityMeta(conversation.priority, isFa);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={[
        "flex w-full cursor-pointer flex-col gap-2 border-b border-[var(--border-default)] p-3.5 text-start transition-colors",
        active ? "bg-[var(--primary-soft-bg)]" : "bg-transparent hover:bg-[var(--bg-subtle)]",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar
            name={conversation.visitorName}
            size="sm"
            status={conversation.status === "OPEN" ? "online" : "offline"}
          />
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-[var(--text-primary)]">
              {conversation.visitorName}
            </p>
            <p className="truncate text-[11px] text-[var(--text-muted)]">
              {conversation.departmentEmoji} {conversation.departmentName}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="font-mono text-[10px] text-[var(--text-muted)]">
            {conversation.lastMessageAt}
          </span>
          {conversation.unreadCount > 0 ? (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--primary-bg)] px-1.5 font-mono text-[10px] font-bold text-white">
              {conversation.unreadCount}
            </span>
          ) : null}
        </div>
      </div>

      <p className="line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
        {conversation.lastMessagePreview}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <Badge tone={prio.tone}>{prio.label}</Badge>
          <Badge tone="neutral">{getStatusLabel(conversation.status, isFa)}</Badge>
        </div>
        {conversation.assignedAgentName ? (
          <span className="text-[10px] text-[var(--text-muted)]">
            {conversation.assignedAgentName}
          </span>
        ) : (
          <span className="text-[10px] font-medium text-[var(--warning-fg)]">
            {t("تخصیص‌نیافته", "Unassigned")}
          </span>
        )}
      </div>
    </button>
  );
}

/* 5. ConversationList */
export function ConversationList({
  conversations,
  selectedId,
  onSelect,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
}: {
  readonly conversations: readonly InboxConversation[];
  readonly selectedId: string | null;
  readonly onSelect: (id: string) => void;
  readonly searchQuery: string;
  readonly onSearchChange: (q: string) => void;
  readonly statusFilter: ConversationStatus | "ALL";
  readonly onStatusFilterChange: (s: ConversationStatus | "ALL") => void;
}) {
  const { t } = useApp();

  return (
    <div className="flex h-full flex-col bg-[var(--bg-sidebar)]">
      <div className="space-y-2.5 border-b border-[var(--border-default)] p-3">
        <div className="flex items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3">
          <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t("جستجو در گفتگوها...", "Search conversations...")}
            className="h-9 w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
        </div>

        <CustomSelect
          value={statusFilter}
          onChange={(v) => onStatusFilterChange(v as ConversationStatus | "ALL")}
          options={[
            { value: "ALL", label: t("همه وضعیت‌ها", "All Statuses") },
            { value: "OPEN", label: t("باز (OPEN)", "Open (OPEN)") },
            { value: "PENDING", label: t("در انتظار (PENDING)", "Pending (PENDING)") },
            { value: "RESOLVED", label: t("حل‌شده (RESOLVED)", "Resolved (RESOLVED)") },
            { value: "ARCHIVED", label: t("آرشیو (ARCHIVED)", "Archived (ARCHIVED)") },
          ]}
        />
      </div>

      <div className="flex-1 overflow-y-auto">
        {conversations.length === 0 ? (
          <p className="p-8 text-center text-xs text-[var(--text-muted)]">
            {t("گفتگویی با این فیلتر پیدا نشد.", "No conversations match this filter.")}
          </p>
        ) : (
          conversations.map((c) => (
            <ConversationItem
              key={c.id}
              conversation={c}
              active={c.id === selectedId}
              onSelect={() => onSelect(c.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}

/* 6. AttachmentPreview */
export function AttachmentPreview({ attachment }: { readonly attachment: InboxAttachment }) {
  const { t } = useApp();
  return (
    <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-[11px]">
      <span className="flex min-w-0 items-center gap-2">
        <FileText className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate font-mono">{attachment.fileName}</span>
      </span>
      <span className="shrink-0 font-mono text-[10px] opacity-80">
        {Math.max(1, Math.round(attachment.sizeBytes / 1024))}KB •{" "}
        {attachment.scanStatus === "CLEAN"
          ? t("امن", "Clean")
          : attachment.scanStatus === "INFECTED"
            ? t("مسدود", "Blocked")
            : t("در حال اسکن", "Scanning")}
      </span>
    </div>
  );
}

/* 7. InternalNote */
export function InternalNote({ message }: { readonly message: InboxMessage }) {
  const { t } = useApp();
  return (
    <div className="mx-auto w-full max-w-2xl rounded-2xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-3.5 text-xs">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--warning-fg)]">
        <span className="flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5" />
          {t(
            `یادداشت داخلی تیمی (${message.senderName}) — مخفی از مشتری`,
            `Private Internal Note (${message.senderName}) — hidden from customer`,
          )}
        </span>
        <span className="font-mono text-[10px] opacity-80">{message.createdAt}</span>
      </div>
      <p className="leading-relaxed whitespace-pre-wrap text-[var(--text-primary)]">
        {message.body}
      </p>
    </div>
  );
}

/* 8. MessageBubble */
export function MessageBubble({
  message,
  onRetry,
}: {
  readonly message: InboxMessage;
  readonly onRetry: (message: InboxMessage) => void;
}) {
  const { t } = useApp();

  if (message.isInternalNote || message.senderType === "INTERNAL_NOTE") {
    return <InternalNote message={message} />;
  }

  if (message.senderType === "SYSTEM") {
    return (
      <div className="my-1 flex justify-center">
        <span className="rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-1 text-[11px] text-[var(--text-muted)]">
          {message.body} • {message.createdAt}
        </span>
      </div>
    );
  }

  const isAgent = message.senderType === "AGENT";

  return (
    <div
      className={[
        "flex max-w-[85%] flex-col gap-1 sm:max-w-[72%]",
        isAgent ? "ms-auto items-end" : "me-auto items-start",
      ].join(" ")}
    >
      <span className="px-1 text-[10px] text-[var(--text-muted)]">{message.senderName}</span>
      <div
        className={[
          "rounded-2xl px-4 py-2.5 text-xs leading-relaxed sm:text-sm",
          isAgent
            ? "rounded-ee-sm bg-[var(--primary-bg)] text-white"
            : "rounded-es-sm border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-primary)]",
        ].join(" ")}
      >
        <p className="whitespace-pre-wrap">{message.body}</p>
        {message.attachments?.map((att) => (
          <AttachmentPreview key={att.id} attachment={att} />
        ))}
      </div>

      <div className="flex items-center gap-2 px-1 font-mono text-[10px] text-[var(--text-muted)]">
        <span>{message.createdAt}</span>
        {isAgent ? (
          message.deliveryStatus === "SENDING" ? (
            <span>{t("در حال ارسال...", "Sending...")}</span>
          ) : message.deliveryStatus === "FAILED" ? (
            <button
              type="button"
              onClick={() => onRetry(message)}
              className="inline-flex cursor-pointer items-center gap-1 font-sans text-[var(--danger-fg)] hover:underline"
            >
              <RotateCcw className="h-3 w-3" />
              {t("خطا — تلاش مجدد", "Failed — Retry")}
            </button>
          ) : (
            <span className="inline-flex items-center gap-0.5 text-[var(--success-fg)]">
              <CheckCheck className="h-3 w-3" />
              {t("ارسال شد", "Sent")}
            </span>
          )
        ) : null}
      </div>
    </div>
  );
}

/* 9. MessageTimeline (Virtualized Window + Load Older Pagination + Scroll Anchoring) */
export function MessageTimeline({
  messages,
  hasOlder,
  onLoadOlder,
  onRetryMessage,
}: {
  readonly messages: readonly InboxMessage[];
  readonly hasOlder: boolean;
  readonly onLoadOlder: () => void;
  readonly onRetryMessage: (message: InboxMessage) => void;
}) {
  const { t } = useApp();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(60);
  const wasNearBottomRef = useRef(true);

  const visibleMessages = useMemo(
    () => (messages.length > visibleCount ? messages.slice(-visibleCount) : messages),
    [messages, visibleCount],
  );

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (wasNearBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    wasNearBottomRef.current = distanceFromBottom < 120;
    if (el.scrollTop < 40 && messages.length > visibleCount) {
      setVisibleCount((v) => v + 40);
    }
  };

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-4 py-4"
    >
      {hasOlder ? (
        <div className="flex justify-center">
          <Button variant="secondary" size="sm" onClick={onLoadOlder}>
            {t("بارگذاری پیام‌های قدیمی‌تر", "Load older messages")}
          </Button>
        </div>
      ) : null}

      {visibleMessages.map((msg) => (
        <MessageBubble key={msg.id} message={msg} onRetry={onRetryMessage} />
      ))}
    </div>
  );
}

/* 10. MessageComposer (Unified Bottom Composer + Multi-Tab Draft Sync + / Slash Macros + Drag&Drop) */
export function MessageComposer({
  conversationId,
  macros,
  manageMacrosHref,
  onSend,
}: {
  readonly conversationId: string;
  readonly macros: readonly InboxMacro[];
  readonly manageMacrosHref?: string;
  readonly onSend: (payload: {
    readonly content: string;
    readonly isInternalNote: boolean;
    readonly files: readonly File[];
  }) => void;
}) {
  const { locale, t } = useApp();
  const attachmentDisabledNotice = getAttachmentsTemporarilyUnavailableMessage(locale);
  const tabId = useId();
  const [content, setContent] = useState(() => loadDraftFromStorage(conversationId)?.content ?? "");
  const [isInternalNote, setIsInternalNote] = useState(
    () => loadDraftFromStorage(conversationId)?.isInternalNote ?? false,
  );
  const [queuedFiles, setQueuedFiles] = useState<readonly File[]>([]);
  const [slashOpen, setSlashOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const slashPopupRef = useRef<HTMLDivElement>(null);
  const slashTriggerRef = useRef<HTMLButtonElement>(null);
  const composerInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("pingdesk_inbox_drafts");
    channel.onmessage = (event: MessageEvent<ConversationDraft>) => {
      const incoming = event.data;
      if (!incoming || incoming.conversationId !== conversationId) return;
      if (incoming.tabId === tabId) return;
      const merged = mergeDraftByTimestamp(loadDraftFromStorage(conversationId), incoming);
      setContent(merged.content);
      setIsInternalNote(merged.isInternalNote);
    };
    return () => channel.close();
  }, [conversationId, tabId]);

  const updateDraft = (nextContent: string, nextInternal: boolean) => {
    setContent(nextContent);
    setIsInternalNote(nextInternal);
    setSlashOpen(nextContent.startsWith("/"));
    persistAndBroadcastDraft({
      conversationId,
      content: nextContent,
      isInternalNote: nextInternal,
      tabId,
    });
  };

  useDismissOnOutside([slashPopupRef, slashTriggerRef, composerInputRef], slashOpen, () => {
    setSlashOpen(false);
    if (content.trim() === "/") {
      updateDraft("", isInternalNote);
    }
  });

  const filteredMacros = useMemo(() => {
    if (!slashOpen) return [];
    const term = content.slice(1).trim().toLowerCase();
    return macros.filter(
      (m) => m.shortcut.toLowerCase().includes(term) || m.title.toLowerCase().includes(term),
    );
  }, [slashOpen, content, macros]);

  const submit = () => {
    const trimmed = content.trim();
    if (!trimmed && queuedFiles.length === 0) return;
    onSend({
      content: trimmed || t("[فایل پیوست]", "[Attachment]"),
      isInternalNote,
      files: queuedFiles,
    });
    setContent("");
    setQueuedFiles([]);
    setSlashOpen(false);
    clearDraftFromStorage(conversationId);
  };

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
      }}
      className={[
        "relative border-t p-3 transition-colors",
        isInternalNote
          ? "border-[var(--warning-border)] bg-[var(--warning-bg)]"
          : "border-[var(--border-default)] bg-[var(--bg-surface)]",
      ].join(" ")}
    >
      {/* / Slash Macro Popover */}
      {slashOpen ? (
        <div
          ref={slashPopupRef}
          style={{ boxShadow: "var(--shadow-floating)" }}
          className="absolute inset-x-3 inset-be-full z-30 mb-2 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/80 px-3 py-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
              {t("پاسخ‌های آماده (Macros)", "Canned Macros")}
            </span>
            {manageMacrosHref ? (
              <Link
                href={manageMacrosHref}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary-bg)] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm transition-colors hover:bg-[var(--primary-hover)]"
              >
                <Plus className="h-3 w-3" />
                {t("ساخت پاسخ آماده جدید", "Create New Macro")}
              </Link>
            ) : null}
          </div>
          <div className="max-h-52 overflow-y-auto p-1.5">
            {filteredMacros.length === 0 ? (
              <p className="px-2.5 py-3 text-center text-[11px] text-[var(--text-muted)]">
                {t(
                  "پاسخ آماده‌ای مطابق جستجو یافت نشد. از دکمه بالا پاسخ جدید بسازید.",
                  "No matching canned response found. Create one using the button above.",
                )}
              </p>
            ) : (
              filteredMacros.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    updateDraft(m.body, isInternalNote);
                    setSlashOpen(false);
                  }}
                  className="flex w-full cursor-pointer flex-col gap-0.5 rounded-xl px-2.5 py-2 text-start hover:bg-[var(--bg-subtle)]"
                >
                  <span className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                    <span className="font-mono text-[var(--primary-soft-fg)]">/{m.shortcut}</span>
                    <span>{m.title}</span>
                  </span>
                  <span className="line-clamp-1 text-[11px] text-[var(--text-muted)]">
                    {m.body}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}

      {/* Mode Switcher Tabs (Attached directly to Composer) */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-0.5">
          <button
            type="button"
            onClick={() => updateDraft(content, false)}
            className={[
              "cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-all",
              !isInternalNote
                ? "bg-[var(--primary-bg)] text-white shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            ].join(" ")}
          >
            {t("پاسخ به مشتری", "Customer Reply")}
          </button>
          <button
            type="button"
            onClick={() => updateDraft(content, true)}
            className={[
              "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-all",
              isInternalNote
                ? "bg-amber-500 text-slate-950 shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            ].join(" ")}
          >
            <Lock className="h-3 w-3" />
            {t("یادداشت داخلی", "Internal Note")}
          </button>
        </div>

        <button
          ref={slashTriggerRef}
          type="button"
          onClick={() => {
            if (slashOpen) {
              setSlashOpen(false);
              if (content.trim() === "/") updateDraft("", isInternalNote);
            } else {
              updateDraft(content.startsWith("/") ? content : "/", isInternalNote);
              setSlashOpen(true);
            }
          }}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:border-[var(--primary-border)]"
        >
          <Sparkles className="h-3 w-3 text-[var(--primary-soft-fg)]" />
          {t("/ پاسخ آماده", "/ Macros")}
        </button>
      </div>

      {/* Queued Attachments */}
      {queuedFiles.length > 0 ? (
        <div className="mb-2 flex flex-wrap gap-2">
          {queuedFiles.map((f, i) => (
            <span
              key={`${f.name}-${i}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px]"
            >
              <Paperclip className="h-3 w-3 text-[var(--primary-soft-fg)]" />
              <span className="max-w-[140px] truncate font-mono">{f.name}</span>
              <button
                type="button"
                aria-label={t("حذف فایل پیوست", "Remove attachment")}
                onClick={() => setQueuedFiles((prev) => prev.filter((_, idx) => idx !== i))}
                className="text-[var(--text-muted)] hover:text-[var(--danger-fg)]"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      {/* Textarea + Send */}
      <div className="flex items-stretch gap-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          disabled
          accept=".png,.jpg,.jpeg,.webp,.pdf,.txt"
          className="hidden"
          onChange={(e) => {
            e.target.value = "";
          }}
        />
        <Button
          variant="secondary"
          size="icon"
          disabled
          title={attachmentDisabledNotice}
          aria-label={attachmentDisabledNotice}
          onClick={() => undefined}
          className="h-auto self-stretch px-3"
        >
          <Paperclip className="h-4 w-4" />
        </Button>

        <textarea
          ref={composerInputRef}
          rows={2}
          value={content}
          onChange={(e) => updateDraft(e.target.value, isInternalNote)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={
            isInternalNote
              ? t(
                  "یادداشت داخلی برای همکاران بنویسید (برای مشتری نمایش داده نمی‌شود)...",
                  "Write a private internal note for teammates (never visible to the customer)...",
                )
              : t(
                  "پاسخ به مشتری را بنویسید یا برای پاسخ آماده / بزنید... (Enter برای ارسال)",
                  "Reply to the customer or type / for macros... (Enter to send)",
                )
          }
          className="max-h-36 min-h-[48px] flex-1 resize-none rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--primary-border)] focus:outline-none sm:text-sm"
        />

        <button
          type="button"
          onClick={submit}
          aria-label={
            isInternalNote
              ? t("ثبت یادداشت داخلی", "Add Internal Note")
              : t("ارسال پیام", "Send Message")
          }
          title={
            isInternalNote
              ? t("ثبت یادداشت داخلی", "Add Internal Note")
              : t("ارسال پیام", "Send Message")
          }
          className={[
            "flex w-12 shrink-0 cursor-pointer items-center justify-center self-stretch rounded-xl shadow-sm transition-transform hover:scale-[1.03] active:scale-95",
            isInternalNote
              ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
              : "bg-[var(--primary-bg)] text-white hover:bg-[var(--primary-hover)]",
          ].join(" ")}
        >
          <Send className="h-4 w-4 rtl:-scale-x-100" />
        </button>
      </div>
      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
        <ShieldAlert className="h-3 w-3 shrink-0 text-[var(--warning-fg)]" />
        <span>{attachmentDisabledNotice}</span>
      </p>
    </div>
  );
}

/* 11. AssignmentSelector */
export function AssignmentSelector({
  agents,
  assignedAgentId,
  onAssign,
}: {
  readonly agents: readonly InboxAgent[];
  readonly assignedAgentId: string | null;
  readonly onAssign: (agentId: string | null) => void;
}) {
  const { t } = useApp();
  return (
    <CustomSelect
      label={t("مسئول گفتگو (Assignment)", "Assigned Agent")}
      value={assignedAgentId ?? "UNASSIGNED"}
      searchable
      onChange={(v) => onAssign(v === "UNASSIGNED" ? null : v)}
      options={[
        { value: "UNASSIGNED", label: t("تخصیص‌نیافته (صف عمومی)", "Unassigned (Shared Queue)") },
        ...agents.map((a) => ({
          value: a.id,
          label: a.name,
          subtitle: a.role,
          badge: a.online ? t("آنلاین", "Online") : t("آفلاین", "Offline"),
        })),
      ]}
    />
  );
}

/* 12. PrioritySelector */
export function PrioritySelector({
  priority,
  onChange,
}: {
  readonly priority: ConversationPriority;
  readonly onChange: (next: ConversationPriority) => void;
}) {
  const { t } = useApp();
  return (
    <CustomSelect
      label={t("اولویت گفتگو (Priority)", "Priority")}
      value={priority}
      onChange={(v) => onChange(v as ConversationPriority)}
      options={[
        { value: "LOW", label: t("کم (LOW)", "Low (LOW)") },
        { value: "NORMAL", label: t("عادی (NORMAL)", "Normal (NORMAL)") },
        { value: "HIGH", label: t("بالا (HIGH)", "High (HIGH)") },
        { value: "URGENT", label: t("فوری (URGENT)", "Urgent (URGENT)") },
      ]}
    />
  );
}

/* 13. VisitorContext */
export function VisitorContext({
  conversation,
  agents,
  onAssign,
  onPriorityChange,
  onStatusChange,
  onSimulateConflict,
}: {
  readonly conversation: InboxConversation;
  readonly agents: readonly InboxAgent[];
  readonly onAssign: (agentId: string | null) => void;
  readonly onPriorityChange: (p: ConversationPriority) => void;
  readonly onStatusChange: (s: ConversationStatus) => void;
  readonly onSimulateConflict: () => void;
}) {
  const { t } = useApp();

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto bg-[var(--bg-sidebar)] p-4">
      <div className="flex items-center gap-3">
        <Avatar name={conversation.visitorName} size="lg" status="online" />
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold text-[var(--text-primary)]">
            {conversation.visitorName}
          </h3>
          <p className="truncate font-mono text-xs text-[var(--text-muted)]">
            {conversation.visitorEmail}
          </p>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[var(--text-muted)]">
            {t("نسخه قفل خوش‌بینانه", "Optimistic Lock Version")}
          </span>
          <Badge tone="info">v{conversation.version}</Badge>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[var(--text-muted)]">{t("وضعیت SLA", "SLA Status")}</span>
          <SLAIndicator minutesRemaining={conversation.slaRemainingMinutes} />
        </div>
        <div className="flex items-center gap-2 text-[var(--text-secondary)]">
          <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
          <span dir="ltr" className="truncate font-mono text-[11px]">
            {conversation.visitorPageUrl}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[var(--text-secondary)]">
          <Laptop className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
          <span>
            {conversation.visitorDevice} • {conversation.visitorLocation}
          </span>
        </div>
      </div>

      <CustomSelect
        label={t("وضعیت چرخه گفتگو (4-State)", "Conversation Status (4-State)")}
        value={conversation.status}
        onChange={(v) => onStatusChange(v as ConversationStatus)}
        options={[
          { value: "OPEN", label: t("باز (OPEN)", "Open (OPEN)") },
          { value: "PENDING", label: t("در انتظار مشتری (PENDING)", "Pending Customer (PENDING)") },
          { value: "RESOLVED", label: t("حل‌شده (RESOLVED)", "Resolved (RESOLVED)") },
          { value: "ARCHIVED", label: t("آرشیو (ARCHIVED)", "Archived (ARCHIVED)") },
        ]}
      />

      <AssignmentSelector
        agents={agents}
        assignedAgentId={conversation.assignedAgentId}
        onAssign={onAssign}
      />

      <PrioritySelector priority={conversation.priority} onChange={onPriorityChange} />

      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
          <Tag className="h-3.5 w-3.5" />
          {t("برچسب‌ها", "Tags")}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {conversation.tags.map((tag) => (
            <Badge key={tag} tone="primary">
              #{tag}
            </Badge>
          ))}
        </div>
      </div>

      <div className="mt-auto rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
          <ShieldAlert className="h-3.5 w-3.5 text-[var(--warning-fg)]" />
          {t("کنترل هم‌زمانی اتمیک", "Atomic Concurrency Guard")}
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
          {t(
            "تغییر وضعیت و تخصیص از طریق RPC اتمیک با بررسی version انجام می‌شود.",
            "Status and assignment changes run through an atomic RPC checking optimistic version.",
          )}
        </p>
        <Button
          variant="secondary"
          size="sm"
          className="mt-2.5 w-full"
          leftIcon={<Check className="h-3.5 w-3.5" />}
          onClick={onSimulateConflict}
        >
          {t("تست همگام‌سازی 409 Conflict", "Simulate 409 Conflict Resync")}
        </Button>
      </div>
    </div>
  );
}
