"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Info,
  Loader2,
  PanelLeftClose,
  RefreshCw,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/DataDisplay";
import { Drawer } from "@/components/ui/Overlays";
import { useDismissOnOutside } from "@/hooks/useClickOutside";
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
import { localizeApiError } from "@/lib/errors/localize-api-error";
import { getSupabaseBrowserClient, syncRealtimeAuth } from "@/lib/supabase/client";
import type { ConversationPriority, ConversationStatus, Locale } from "@/types/domain";

interface ApiEnvelope<T> {
  readonly success?: boolean;
  readonly data?: T;
  readonly meta?: { readonly nextCursor?: string | null; readonly hasMore?: boolean } | null;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly details?: Record<string, unknown>;
  };
}

interface RawConversationRow {
  readonly id: string;
  readonly department_id?: string | null;
  readonly assigned_agent_id?: string | null;
  readonly status: ConversationStatus;
  readonly priority: ConversationPriority;
  readonly subject?: string | null;
  readonly tags?: string[] | null;
  readonly version: number;
  readonly last_message_at?: string | null;
  readonly last_message_preview?: string | null;
  readonly visitor_identities?: {
    readonly display_name?: string | null;
    readonly email?: string | null;
    readonly metadata?: Record<string, unknown> | null;
  } | null;
  readonly departments?: {
    readonly id?: string | null;
    readonly name?: string | null;
    readonly emoji?: string | null;
  } | null;
}

interface RawMessageRow {
  readonly id: string;
  readonly conversation_id: string;
  readonly seq_number?: number | null;
  readonly sender_type: "VISITOR" | "AGENT" | "SYSTEM";
  readonly sender_user_id?: string | null;
  readonly content: string;
  readonly is_internal_note: boolean;
  readonly idempotency_key: string;
  readonly created_at: string;
  readonly message_attachments?: Array<{
    readonly id: string;
    readonly safe_file_name: string;
    readonly detected_mime: string;
    readonly byte_size: number;
    readonly scan_status: "PENDING_SCAN" | "CLEAN" | "INFECTED" | "FAILED";
  }>;
}

function formatClock(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString(locale === "fa" ? "fa-IR" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function mapRawConversation(
  row: RawConversationRow,
  agents: readonly InboxAgent[],
  locale: Locale,
): InboxConversation {
  const visitor = row.visitor_identities;
  const dept = row.departments;
  const meta = visitor?.metadata ?? {};
  const assignedAgent = agents.find((a) => a.id === row.assigned_agent_id) ?? null;

  return {
    id: row.id,
    visitorName: visitor?.display_name?.trim() || (locale === "fa" ? "بازدیدکننده" : "Visitor"),
    visitorEmail: visitor?.email?.trim() || "—",
    visitorPageUrl: typeof meta.currentPageUrl === "string" ? meta.currentPageUrl : "—",
    visitorLocation: typeof meta.location === "string" ? meta.location : "—",
    visitorDevice: typeof meta.device === "string" ? meta.device : "—",
    departmentId: row.department_id ?? dept?.id ?? "",
    departmentName: dept?.name ?? (locale === "fa" ? "پشتیبانی" : "Support"),
    departmentEmoji: dept?.emoji ?? "💬",
    status: row.status,
    priority: row.priority,
    assignedAgentId: row.assigned_agent_id ?? null,
    assignedAgentName: assignedAgent?.name ?? null,
    version: row.version,
    unreadCount: 0,
    slaRemainingMinutes: 15,
    lastMessagePreview: row.last_message_preview ?? "",
    lastMessageAt: formatClock(row.last_message_at, locale),
    tags: Array.isArray(row.tags) ? row.tags : [],
    activeViewers: [],
  };
}

function mapRawMessage(
  row: RawMessageRow,
  agents: readonly InboxAgent[],
  visitorName: string,
  locale: Locale,
): InboxMessage {
  const agent = row.sender_user_id ? agents.find((a) => a.id === row.sender_user_id) : null;
  const senderType = row.is_internal_note
    ? "INTERNAL_NOTE"
    : row.sender_type === "SYSTEM"
      ? "SYSTEM"
      : row.sender_type === "VISITOR"
        ? "VISITOR"
        : "AGENT";

  const senderName =
    senderType === "VISITOR"
      ? visitorName
      : senderType === "SYSTEM"
        ? "System"
        : agent?.name || (locale === "fa" ? "اپراتور" : "Agent");

  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderType,
    senderName,
    body: row.content,
    isInternalNote: Boolean(row.is_internal_note),
    idempotencyKey: row.idempotency_key,
    deliveryStatus: "SENT",
    createdAt: formatClock(row.created_at, locale),
    attachments: (row.message_attachments ?? []).map((a) => ({
      id: a.id,
      fileName: a.safe_file_name,
      mimeType: a.detected_mime,
      sizeBytes: a.byte_size,
      scanStatus: a.scan_status,
    })),
  };
}

function deduplicateMessages(list: readonly InboxMessage[]): InboxMessage[] {
  const seen = new Map<string, InboxMessage>();
  for (const m of list) {
    const key = m.idempotencyKey || m.id;
    seen.set(key, m);
  }
  return Array.from(seen.values());
}

export function LiveInboxWorkspace({
  workspaceId,
  workspaceSlug,
  siteId,
}: {
  readonly workspaceId: string | null;
  readonly workspaceSlug: string;
  readonly siteId: string;
}) {
  const { locale, t, pushToast } = useApp();

  const [agents, setAgents] = useState<readonly InboxAgent[]>([]);
  const [departments, setDepartments] = useState<
    readonly {
      readonly id: string;
      readonly name: string;
      readonly emoji: string;
      readonly color: string;
      readonly is_enabled: boolean;
    }[]
  >([]);
  const [macros, setMacros] = useState<readonly InboxMacro[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentRole, setCurrentRole] = useState<string | null>(null);

  const [transferOpen, setTransferOpen] = useState(false);
  const [transferDeptId, setTransferDeptId] = useState<string>("");
  const [transferNote, setTransferNote] = useState("");
  const [transferring, setTransferring] = useState(false);
  const transferPopoverRef = useRef<HTMLDivElement>(null);
  useDismissOnOutside(transferPopoverRef, transferOpen, () => setTransferOpen(false));

  const [conversations, setConversations] = useState<readonly InboxConversation[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMoreConvs, setHasMoreConvs] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, readonly InboxMessage[]>>({});
  const [olderCursorByConv, setOlderCursorByConv] = useState<Record<string, string | null>>({});
  const [hasOlderByConv, setHasOlderByConv] = useState<Record<string, boolean>>({});
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);

  const [mobileView, setMobileView] = useState<"list" | "chat">("list");
  const [contextDrawerOpen, setContextDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ConversationStatus | "ALL">("ALL");
  const [connectionState, setConnectionState] = useState<"CONNECTED" | "RECONNECTING" | "CONFLICT">(
    "CONNECTED",
  );

  const [listWidth, setListWidth] = useState(310);
  const [contextWidth, setContextWidth] = useState(300);
  const agentsRef = useRef<readonly InboxAgent[]>([]);
  useEffect(() => {
    agentsRef.current = agents;
  }, [agents]);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? null,
    [conversations, selectedId],
  );

  const fetchTeamContext = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const res = await fetch(
        `/api/v1/team/members?workspaceId=${encodeURIComponent(workspaceId)}&siteId=${encodeURIComponent(siteId)}`,
        { cache: "no-store" },
      );
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<{
        currentUserId: string;
        currentRole: string;
        members: readonly InboxAgent[];
        macros: readonly InboxMacro[];
      }>;
      if (res.ok && json.success && json.data) {
        setAgents(json.data.members);
        setMacros(json.data.macros);
        setCurrentUserId(json.data.currentUserId);
        setCurrentRole(json.data.currentRole);
      }
      const deptRes = await fetch(
        `/api/v1/departments?workspaceId=${encodeURIComponent(workspaceId)}&siteId=${encodeURIComponent(siteId)}`,
        { cache: "no-store" },
      );
      const deptJson = (await deptRes.json().catch(() => ({}))) as ApiEnvelope<
        readonly {
          readonly id: string;
          readonly name: string;
          readonly emoji: string;
          readonly color: string;
          readonly is_enabled: boolean;
        }[]
      >;
      if (deptRes.ok && deptJson.success && Array.isArray(deptJson.data)) {
        setDepartments(deptJson.data.filter((d) => d.is_enabled));
      }
    } catch {
      // Non-blocking: team metadata retries on manual refresh
    }
  }, [workspaceId, siteId]);

  const fetchConversations = useCallback(
    async (opts?: { cursor?: string | null; append?: boolean }) => {
      if (!workspaceId) {
        setLoadingList(false);
        setListError(
          t(
            "فضای کاری معتبر برای این سایت یافت نشد. لطفاً وارد حساب خود شوید.",
            "No authorized workspace found for this site. Please sign in.",
          ),
        );
        return;
      }
      if (!opts?.append) setLoadingList(true);
      setListError(null);

      try {
        const sp = new URLSearchParams({
          workspaceId,
          siteId,
          limit: "30",
        });
        if (statusFilter !== "ALL") sp.set("status", statusFilter);
        if (searchQuery.trim()) sp.set("q", searchQuery.trim());
        if (opts?.cursor) sp.set("cursor", opts.cursor);

        const res = await fetch(`/api/v1/inbox?${sp.toString()}`, { cache: "no-store" });
        const json = (await res.json().catch(() => ({}))) as ApiEnvelope<
          readonly RawConversationRow[]
        >;
        if (!res.ok || !json.success || !Array.isArray(json.data)) {
          setListError(
            localizeApiError(json.error, locale, {
              fa: "بارگذاری صندوق گفتگو ناموفق بود.",
              en: "Failed to load inbox conversations.",
            }),
          );
          if (!opts?.append) setConversations([]);
          return;
        }

        const mapped = json.data.map((r) => mapRawConversation(r, agentsRef.current, locale));
        setConversations((prev) => (opts?.append ? [...prev, ...mapped] : mapped));
        setNextCursor(json.meta?.nextCursor ?? null);
        setHasMoreConvs(Boolean(json.meta?.hasMore));
        if (!opts?.append && mapped.length > 0) {
          setSelectedId((cur) =>
            cur && mapped.some((c) => c.id === cur) ? cur : (mapped[0]?.id ?? null),
          );
        }
      } catch {
        setListError(
          t("خطا در ارتباط با سرور هنگام بارگذاری گفتگوها.", "Network error loading inbox."),
        );
      } finally {
        setLoadingList(false);
      }
    },
    [workspaceId, siteId, statusFilter, searchQuery, locale, t],
  );

  const fetchMessages = useCallback(
    async (conversationId: string, opts?: { before?: string | null; prepend?: boolean }) => {
      if (!workspaceId) return;
      if (!opts?.prepend) setLoadingMessages(true);
      setMessagesError(null);
      try {
        const sp = new URLSearchParams({
          workspaceId,
          siteId,
          limit: "40",
        });
        if (opts?.before) sp.set("before", opts.before);

        const res = await fetch(
          `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages?${sp.toString()}`,
          { cache: "no-store" },
        );
        const json = (await res.json().catch(() => ({}))) as ApiEnvelope<readonly RawMessageRow[]>;
        if (!res.ok || !json.success || !Array.isArray(json.data)) {
          setMessagesError(
            localizeApiError(json.error, locale, {
              fa: "بارگذاری پیام‌های گفتگو ناموفق بود.",
              en: "Failed to load messages.",
            }),
          );
          return;
        }

        const conv = conversations.find((c) => c.id === conversationId);
        const visitorName = conv?.visitorName ?? (locale === "fa" ? "بازدیدکننده" : "Visitor");
        const mapped = json.data.map((m) =>
          mapRawMessage(m, agentsRef.current, visitorName, locale),
        );

        setMessagesByConv((prev) => {
          const existing = prev[conversationId] ?? [];
          const combined = opts?.prepend ? [...mapped, ...existing] : mapped;
          return { ...prev, [conversationId]: deduplicateMessages(combined) };
        });
        setOlderCursorByConv((prev) => ({
          ...prev,
          [conversationId]: json.meta?.nextCursor ?? null,
        }));
        setHasOlderByConv((prev) => ({
          ...prev,
          [conversationId]: Boolean(json.meta?.hasMore),
        }));
      } catch {
        setMessagesError(t("خطا در دریافت پیام‌ها از سرور.", "Network error loading messages."));
      } finally {
        setLoadingMessages(false);
      }
    },
    [workspaceId, siteId, conversations, locale, t],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchTeamContext();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchTeamContext]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchConversations();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchConversations]);

  useEffect(() => {
    if (!selectedId) return;
    const timer = window.setTimeout(() => {
      void fetchMessages(selectedId);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [selectedId, fetchMessages]);

  // Real Supabase Realtime Private Channels with JWT auth (syncRealtimeAuth) + Reconnect Reconciliation
  useEffect(() => {
    if (!workspaceId || !siteId || !currentUserId) return;
    let active = true;
    const subscribedChannels: Array<
      ReturnType<ReturnType<typeof getSupabaseBrowserClient>["channel"]>
    > = [];

    const setupRealtime = async () => {
      try {
        const authed = await syncRealtimeAuth();
        if (!authed || !active) return;

        const supabase = getSupabaseBrowserClient();
        const canSubscribeInbox =
          currentRole === "OWNER" || currentRole === "ADMIN" || currentRole === "SUPERVISOR";
        const primaryTopic = canSubscribeInbox
          ? `site:${siteId}:inbox`
          : `site:${siteId}:agent:${currentUserId}`;

        const primaryChannel = supabase
          .channel(primaryTopic, { config: { private: true } })
          .on("broadcast", { event: "*" }, () => {
            if (!active) return;
            void fetchConversations();
            if (selectedId) void fetchMessages(selectedId);
          })
          .subscribe((status: string) => {
            if (!active) return;
            if (status === "SUBSCRIBED") {
              setConnectionState((prev) => (prev === "RECONNECTING" ? "CONNECTED" : prev));
            } else if (
              status === "CHANNEL_ERROR" ||
              status === "TIMED_OUT" ||
              status === "CLOSED"
            ) {
              setConnectionState("RECONNECTING");
            }
          });
        subscribedChannels.push(primaryChannel);

        if (selectedId) {
          const convChannel = supabase
            .channel(`site:${siteId}:conv:${selectedId}`, { config: { private: true } })
            .on("broadcast", { event: "*" }, () => {
              if (!active) return;
              void fetchMessages(selectedId);
              void fetchConversations();
            })
            .subscribe();
          subscribedChannels.push(convChannel);
        }
      } catch {
        // Supabase browser env not configured in local offline build — keep UI usable via REST API
      }
    };

    void setupRealtime();

    return () => {
      active = false;
      try {
        const supabase = getSupabaseBrowserClient();
        for (const ch of subscribedChannels) {
          void supabase.removeChannel(ch);
        }
      } catch {
        // Ignore cleanup if client was never initialized
      }
    };
  }, [
    workspaceId,
    siteId,
    currentUserId,
    currentRole,
    selectedId,
    fetchConversations,
    fetchMessages,
  ]);

  const handleSelectConversation = (id: string) => {
    setSelectedId(id);
    setMobileView("chat");
  };

  const dispatchMessageToServer = async (params: {
    conversationId: string;
    content: string;
    isInternalNote: boolean;
    idempotencyKey: string;
    files: readonly File[];
  }) => {
    if (!workspaceId) return;

    // 1. Upload any attached files first via verified private /api/v1/uploads
    for (const file of params.files) {
      const fd = new FormData();
      fd.append("workspaceId", workspaceId);
      fd.append("siteId", siteId);
      fd.append("conversationId", params.conversationId);
      fd.append("file", file);
      const upRes = await fetch("/api/v1/uploads", { method: "POST", body: fd });
      const upJson = (await upRes.json().catch(() => ({}))) as ApiEnvelope<unknown>;
      if (!upRes.ok || !upJson.success) {
        throw new Error(
          localizeApiError(upJson.error, locale, {
            fa: "آپلود فایل پیوست ناموفق بود.",
            en: "Failed to upload attachment.",
          }),
        );
      }
    }

    // 2. Persist message atomically with stable idempotencyKey
    const sp = new URLSearchParams({ workspaceId, siteId });
    const res = await fetch(
      `/api/v1/conversations/${encodeURIComponent(params.conversationId)}/messages?${sp.toString()}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: params.content,
          isInternalNote: params.isInternalNote,
          idempotencyKey: params.idempotencyKey,
        }),
      },
    );
    const json = (await res.json().catch(() => ({}))) as ApiEnvelope<{
      message?: RawMessageRow;
      deduplicated?: boolean;
    }>;

    if (!res.ok || !json.success || !json.data?.message) {
      throw new Error(
        localizeApiError(json.error, locale, {
          fa: "ارسال پیام در سرور ناموفق بود.",
          en: "Failed to persist message.",
        }),
      );
    }

    const serverMsg = mapRawMessage(
      json.data.message,
      agentsRef.current,
      activeConv?.visitorName ?? "",
      locale,
    );

    setMessagesByConv((prev) => {
      const updated = (prev[params.conversationId] ?? []).map((m) =>
        m.idempotencyKey === params.idempotencyKey ? serverMsg : m,
      );
      return { ...prev, [params.conversationId]: deduplicateMessages(updated) };
    });

    if (!params.isInternalNote) {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === params.conversationId
            ? {
                ...c,
                lastMessagePreview: params.content.slice(0, 140),
                lastMessageAt: serverMsg.createdAt,
              }
            : c,
        ),
      );
    }
  };

  const handleSendMessage = async ({
    content,
    isInternalNote,
    files,
  }: {
    readonly content: string;
    readonly isInternalNote: boolean;
    readonly files: readonly File[];
  }) => {
    if (!activeConv || !workspaceId) return;
    const idempotencyKey = crypto.randomUUID();
    const me = agents.find((a) => a.id === currentUserId);

    const optimisticMsg: InboxMessage = {
      id: idempotencyKey,
      conversationId: activeConv.id,
      senderType: isInternalNote ? "INTERNAL_NOTE" : "AGENT",
      senderName: me?.name ?? (locale === "fa" ? "شما" : "You"),
      body: content,
      isInternalNote,
      idempotencyKey,
      deliveryStatus: "SENDING",
      createdAt: formatClock(new Date().toISOString(), locale),
    };

    setMessagesByConv((prev) => ({
      ...prev,
      [activeConv.id]: deduplicateMessages([...(prev[activeConv.id] ?? []), optimisticMsg]),
    }));

    try {
      await dispatchMessageToServer({
        conversationId: activeConv.id,
        content,
        isInternalNote,
        idempotencyKey,
        files,
      });
    } catch (err) {
      // NEVER transition to SENT on failure — mark FAILED and keep message for retry
      setMessagesByConv((prev) => ({
        ...prev,
        [activeConv.id]: (prev[activeConv.id] ?? []).map((m) =>
          m.idempotencyKey === idempotencyKey ? { ...m, deliveryStatus: "FAILED" } : m,
        ),
      }));
      pushToast({
        title: err instanceof Error ? err.message : t("ارسال پیام ناموفق بود", "Message failed"),
        variant: "danger",
      });
    }
  };

  const handleRetryMessage = async (failedMsg: InboxMessage) => {
    setMessagesByConv((prev) => ({
      ...prev,
      [failedMsg.conversationId]: (prev[failedMsg.conversationId] ?? []).map((m) =>
        m.idempotencyKey === failedMsg.idempotencyKey ? { ...m, deliveryStatus: "SENDING" } : m,
      ),
    }));

    try {
      await dispatchMessageToServer({
        conversationId: failedMsg.conversationId,
        content: failedMsg.body,
        isInternalNote: failedMsg.isInternalNote,
        idempotencyKey: failedMsg.idempotencyKey,
        files: [],
      });
      pushToast({
        title: t("پیام با موفقیت ارسال شد", "Message delivered on retry"),
        variant: "success",
      });
    } catch (err) {
      setMessagesByConv((prev) => ({
        ...prev,
        [failedMsg.conversationId]: (prev[failedMsg.conversationId] ?? []).map((m) =>
          m.idempotencyKey === failedMsg.idempotencyKey ? { ...m, deliveryStatus: "FAILED" } : m,
        ),
      }));
      pushToast({
        title: err instanceof Error ? err.message : t("تلاش مجدد ناموفق بود", "Retry failed"),
        variant: "danger",
      });
    }
  };

  const patchActiveConversation = async (payload: {
    status?: ConversationStatus;
    priority?: ConversationPriority;
    assignedAgentId?: string | null;
    departmentId?: string;
  }) => {
    if (!activeConv || !workspaceId) return;
    const prevSnapshot = activeConv;

    // Optimistic update with deterministic rollback on failure/409
    const assignedAgent =
      payload.assignedAgentId !== undefined
        ? (agents.find((a) => a.id === payload.assignedAgentId) ?? null)
        : undefined;

    setConversations((prev) =>
      prev.map((c) =>
        c.id === prevSnapshot.id
          ? {
              ...c,
              ...(payload.status !== undefined ? { status: payload.status } : {}),
              ...(payload.priority !== undefined ? { priority: payload.priority } : {}),
              ...(payload.assignedAgentId !== undefined
                ? {
                    assignedAgentId: payload.assignedAgentId,
                    assignedAgentName: assignedAgent?.name ?? null,
                  }
                : {}),
            }
          : c,
      ),
    );

    try {
      const sp = new URLSearchParams({ workspaceId, siteId });
      const res = await fetch(
        `/api/v1/conversations/${encodeURIComponent(prevSnapshot.id)}?${sp.toString()}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            expectedVersion: prevSnapshot.version,
            ...payload,
          }),
        },
      );
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<{
        version: number;
        status: ConversationStatus;
        assignedAgentId: string | null;
        priority: ConversationPriority;
        tags: readonly string[];
      }>;

      if (res.status === 409) {
        setConnectionState("CONFLICT");
        setConversations((prev) => prev.map((c) => (c.id === prevSnapshot.id ? prevSnapshot : c)));
        pushToast({
          title: t(
            "تداخل نسخه گفتگو (409) — همگام‌سازی مجدد با سرور",
            "Version conflict (409) — syncing latest state from server",
          ),
          variant: "warning",
        });
        await fetchConversations();
        return;
      }

      if (!res.ok || !json.success || !json.data) {
        setConversations((prev) => prev.map((c) => (c.id === prevSnapshot.id ? prevSnapshot : c)));
        pushToast({
          title: localizeApiError(json.error, locale, {
            fa: "به‌روزرسانی گفتگو در سرور ناموفق بود.",
            en: "Failed to update conversation.",
          }),
          variant: "danger",
        });
        return;
      }

      const confirmed = json.data;
      const confirmedAgent = agents.find((a) => a.id === confirmed.assignedAgentId) ?? null;
      const confirmedDept =
        payload.departmentId !== undefined
          ? (departments.find((d) => d.id === payload.departmentId) ?? null)
          : null;
      setConversations((prev) =>
        prev.map((c) =>
          c.id === prevSnapshot.id
            ? {
                ...c,
                version: confirmed.version,
                status: confirmed.status,
                priority: confirmed.priority,
                assignedAgentId: confirmed.assignedAgentId,
                assignedAgentName: confirmedAgent?.name ?? null,
                ...(confirmedDept
                  ? {
                      departmentId: confirmedDept.id,
                      departmentName: confirmedDept.name,
                      departmentEmoji: confirmedDept.emoji,
                    }
                  : {}),
                tags: confirmed.tags,
              }
            : c,
        ),
      );
      pushToast({
        title: t("تغییرات گفتگو با موفقیت در سرور ثبت شد", "Conversation updated atomically"),
        variant: "success",
      });
    } catch {
      setConversations((prev) => prev.map((c) => (c.id === prevSnapshot.id ? prevSnapshot : c)));
      pushToast({
        title: t("خطای شبکه هنگام به‌روزرسانی گفتگو", "Network error updating conversation"),
        variant: "danger",
      });
    }
  };

  const handleTransferDepartment = async () => {
    if (!activeConv || !workspaceId || !transferDeptId) return;
    setTransferring(true);
    try {
      const trimmedNote = transferNote.trim();
      if (trimmedNote.length > 0) {
        await handleSendMessage({
          content: trimmedNote,
          isInternalNote: true,
          files: [],
        });
      }
      await patchActiveConversation({ departmentId: transferDeptId });
      setTransferOpen(false);
      setTransferNote("");
      setTransferDeptId("");
    } finally {
      setTransferring(false);
    }
  };

  const handleResync = async () => {
    setConnectionState("CONNECTED");
    await fetchConversations();
    if (selectedId) await fetchMessages(selectedId);
    pushToast({
      title: t("آخرین وضعیت گفتگو از سرور همگام‌سازی شد", "Resynced with latest server state"),
      variant: "success",
    });
  };

  const startResizeLeft = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = listWidth;
    const onMove = (ev: MouseEvent) => {
      const dirFactor = document.documentElement.dir === "rtl" ? -1 : 1;
      setListWidth(Math.max(250, Math.min(440, startW + (ev.clientX - startX) * dirFactor)));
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
      setContextWidth(Math.max(260, Math.min(420, startW + (ev.clientX - startX) * dirFactor)));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const activeMessages = activeConv ? (messagesByConv[activeConv.id] ?? []) : [];

  return (
    <div
      data-workspace={workspaceSlug}
      data-site={siteId}
      className="flex h-[calc(100dvh-3.5rem)] w-full overflow-hidden bg-[var(--bg-canvas)] lg:h-dvh"
    >
      {/* Panel 1: Conversation List */}
      <div
        className={[
          "flex h-full shrink-0 flex-col border-e border-[var(--border-default)]",
          mobileView === "list" ? "w-full md:w-[300px]" : "hidden md:flex md:w-[300px]",
        ].join(" ")}
        style={{ width: undefined }}
      >
        {listError ? (
          <div className="m-3 space-y-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-xs text-[var(--danger-fg)]">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{listError}</span>
            </div>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void fetchConversations()}
            >
              {t("تلاش مجدد", "Retry")}
            </Button>
          </div>
        ) : null}

        {loadingList && conversations.length === 0 ? (
          <div className="flex flex-1 items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t("در حال بارگذاری گفتگوها...", "Loading conversations...")}
          </div>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 xl:block" style={{ width: `${listWidth}px` }}>
              <ConversationList
                conversations={conversations}
                selectedId={activeConv?.id ?? null}
                onSelect={handleSelectConversation}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
              />
            </div>
            <div className="min-h-0 flex-1 xl:hidden">
              <ConversationList
                conversations={conversations}
                selectedId={activeConv?.id ?? null}
                onSelect={handleSelectConversation}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
              />
            </div>
            {hasMoreConvs && nextCursor ? (
              <div className="border-t border-[var(--border-default)] p-2 text-center">
                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={() => void fetchConversations({ cursor: nextCursor, append: true })}
                >
                  {t("بارگذاری گفتگوهای بیشتر", "Load More Conversations")}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Desktop Resizable Splitter 1 */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t("تغییر عرض لیست گفتگوها", "Resize conversation list")}
        onMouseDown={startResizeLeft}
        className="hidden w-1 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--primary-border)] xl:block"
      />

      {/* Panel 2: Active Conversation Timeline & Unified Composer */}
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
                    <Badge tone="neutral">v{activeConv.version}</Badge>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {departments.length > 1 && currentRole !== "VIEWER" ? (
                  <div ref={transferPopoverRef} className="relative">
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<ArrowLeftRight className="h-3.5 w-3.5" />}
                      onClick={() => {
                        setTransferOpen((prev) => !prev);
                        const firstOther = departments.find(
                          (d) => d.id !== activeConv.departmentId,
                        );
                        if (firstOther && !transferDeptId) setTransferDeptId(firstOther.id);
                      }}
                    >
                      <span className="hidden sm:inline">
                        {t("ارجاع به دپارتمان", "Transfer Dept")}
                      </span>
                    </Button>
                    {transferOpen ? (
                      <div className="absolute end-0 top-full z-40 mt-2 w-80 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 shadow-2xl">
                        <p className="text-xs font-bold text-[var(--text-primary)]">
                          {t("ارجاع گفتگو به دپارتمان تخصصی", "Transfer to Another Department")}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                          {t(
                            "مشتری بدون قطع گفتگو به بخش مقصد منتقل می‌شود و یادداشت زیر محرمانه می‌ماند.",
                            "Customer stays connected seamlessly; optional handoff note stays private.",
                          )}
                        </p>
                        <div className="mt-3 max-h-40 space-y-1.5 overflow-y-auto">
                          {departments.map((d) => {
                            const isCurrent = d.id === activeConv.departmentId;
                            const selected = transferDeptId === d.id;
                            return (
                              <button
                                key={d.id}
                                type="button"
                                disabled={isCurrent}
                                onClick={() => setTransferDeptId(d.id)}
                                className={[
                                  "flex w-full items-center justify-between rounded-xl border px-3 py-2 text-start text-xs font-semibold transition-all",
                                  isCurrent
                                    ? "cursor-not-allowed border-[var(--border-default)] bg-[var(--bg-subtle)]/50 text-[var(--text-muted)] opacity-60"
                                    : selected
                                      ? "cursor-pointer border-[var(--primary-border)] bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]"
                                      : "cursor-pointer border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]",
                                ].join(" ")}
                              >
                                <span>
                                  {d.emoji} {d.name}
                                </span>
                                {isCurrent ? (
                                  <span className="text-[10px]">{t("بخش فعلی", "Current")}</span>
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                        <textarea
                          rows={2}
                          value={transferNote}
                          onChange={(e) => setTransferNote(e.target.value)}
                          placeholder={t(
                            "یادداشت داخلی برای کارشناس مقصد (اختیاری — مخفی از مشتری)...",
                            "Private handoff note for receiving team (optional)...",
                          )}
                          className="mt-3 w-full resize-none rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2 text-xs focus:border-[var(--primary-border)] focus:outline-none"
                        />
                        <Button
                          variant="primary"
                          size="sm"
                          loading={transferring}
                          disabled={!transferDeptId}
                          onClick={() => void handleTransferDepartment()}
                          className="mt-3 w-full"
                        >
                          {t("تأیید و ارجاع گفتگو", "Confirm Department Transfer")}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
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

            <ReconnectBanner state={connectionState} onResync={() => void handleResync()} />
            <PresenceIndicator viewers={activeConv.activeViewers} />

            {messagesError ? (
              <div className="mx-4 mt-3 flex items-center justify-between rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger-fg)]">
                <span>{messagesError}</span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void fetchMessages(activeConv.id)}
                >
                  {t("تلاش مجدد", "Retry")}
                </Button>
              </div>
            ) : null}

            {loadingMessages && activeMessages.length === 0 ? (
              <div className="flex flex-1 items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("در حال بارگذاری پیام‌ها...", "Loading messages...")}
              </div>
            ) : (
              <MessageTimeline
                messages={activeMessages}
                hasOlder={Boolean(hasOlderByConv[activeConv.id])}
                onLoadOlder={() => {
                  const cursor = olderCursorByConv[activeConv.id];
                  if (cursor) {
                    void fetchMessages(activeConv.id, { before: cursor, prepend: true });
                  }
                }}
                onRetryMessage={(m) => void handleRetryMessage(m)}
              />
            )}

            <MessageComposer
              key={activeConv.id}
              conversationId={activeConv.id}
              macros={macros}
              manageMacrosHref={`/w/${workspaceSlug}/s/${siteId}/macros`}
              onSend={(payload) => void handleSendMessage(payload)}
            />
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-xs text-[var(--text-muted)]">
            <PanelLeftClose className="mb-2 h-8 w-8 opacity-40" />
            {conversations.length === 0 && !loadingList
              ? t(
                  "هنوز گفتگویی در این سایت ثبت نشده است.",
                  "No conversations found for this site yet.",
                )
              : t("یک گفتگو را از لیست انتخاب کنید.", "Select a conversation from the list.")}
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

      {/* Panel 3: Visitor Context & Atomic Actions */}
      {activeConv ? (
        <>
          <aside
            style={{ width: `${contextWidth}px` }}
            className="hidden h-full shrink-0 border-s border-[var(--border-default)] xl:block"
          >
            <VisitorContext
              conversation={activeConv}
              agents={agents}
              onAssign={(agentId) => void patchActiveConversation({ assignedAgentId: agentId })}
              onPriorityChange={(priority: ConversationPriority) =>
                void patchActiveConversation({ priority })
              }
              onStatusChange={(status: ConversationStatus) =>
                void patchActiveConversation({ status })
              }
              onSimulateConflict={() => void handleResync()}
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
              onAssign={(agentId) => void patchActiveConversation({ assignedAgentId: agentId })}
              onPriorityChange={(priority) => void patchActiveConversation({ priority })}
              onStatusChange={(status) => void patchActiveConversation({ status })}
              onSimulateConflict={() => {
                setContextDrawerOpen(false);
                void handleResync();
              }}
            />
          </Drawer>
        </>
      ) : null}
    </div>
  );
}
