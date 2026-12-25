export interface ConversationDraft {
  readonly conversationId: string;
  readonly content: string;
  readonly isInternalNote: boolean;
  readonly updatedAt: number;
  readonly tabId: string;
}

const STORAGE_PREFIX = "pd_inbox_draft_v1:";

export function mergeDraftByTimestamp(
  localDraft: ConversationDraft | null,
  incomingDraft: ConversationDraft,
): ConversationDraft {
  if (!localDraft) return incomingDraft;
  return incomingDraft.updatedAt >= localDraft.updatedAt ? incomingDraft : localDraft;
}

export function loadDraftFromStorage(conversationId: string): ConversationDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${conversationId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ConversationDraft>;
    if (
      typeof parsed.conversationId === "string" &&
      typeof parsed.content === "string" &&
      typeof parsed.isInternalNote === "boolean" &&
      typeof parsed.updatedAt === "number" &&
      typeof parsed.tabId === "string"
    ) {
      return parsed as ConversationDraft;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDraftToStorage(draft: ConversationDraft): void {
  if (typeof window === "undefined") return;
  try {
    if (!draft.content.trim()) {
      window.localStorage.removeItem(`${STORAGE_PREFIX}${draft.conversationId}`);
      return;
    }
    window.localStorage.setItem(`${STORAGE_PREFIX}${draft.conversationId}`, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearDraftFromStorage(conversationId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(`${STORAGE_PREFIX}${conversationId}`);
  } catch {
    // Ignore
  }
}

export function persistAndBroadcastDraft(params: {
  readonly conversationId: string;
  readonly content: string;
  readonly isInternalNote: boolean;
  readonly tabId: string;
}): void {
  const draft: ConversationDraft = {
    conversationId: params.conversationId,
    content: params.content,
    isInternalNote: params.isInternalNote,
    updatedAt: Date.now(),
    tabId: params.tabId,
  };
  saveDraftToStorage(draft);
  if (typeof BroadcastChannel !== "undefined") {
    const ch = new BroadcastChannel("pingdesk_inbox_drafts");
    ch.postMessage(draft);
    ch.close();
  }
}
