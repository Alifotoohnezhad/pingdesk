import type {
  AttachmentScanStatus,
  ConversationPriority,
  ConversationStatus,
  MessageDeliveryStatus,
} from "@/types/domain";

export interface InboxAttachment {
  readonly id: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly scanStatus: AttachmentScanStatus;
}

export interface InboxMessage {
  readonly id: string;
  readonly conversationId: string;
  readonly senderType: "VISITOR" | "AGENT" | "INTERNAL_NOTE" | "SYSTEM";
  readonly senderName: string;
  readonly body: string;
  readonly isInternalNote: boolean;
  readonly idempotencyKey: string;
  readonly deliveryStatus: MessageDeliveryStatus;
  readonly createdAt: string;
  readonly attachments?: readonly InboxAttachment[];
}

export interface InboxConversation {
  readonly id: string;
  readonly visitorName: string;
  readonly visitorEmail: string;
  readonly visitorPageUrl: string;
  readonly visitorLocation: string;
  readonly visitorDevice: string;
  readonly departmentId: string;
  readonly departmentName: string;
  readonly departmentEmoji: string;
  readonly status: ConversationStatus;
  readonly priority: ConversationPriority;
  readonly assignedAgentId: string | null;
  readonly assignedAgentName: string | null;
  readonly version: number;
  readonly unreadCount: number;
  readonly slaRemainingMinutes: number;
  readonly lastMessagePreview: string;
  readonly lastMessageAt: string;
  readonly tags: readonly string[];
  readonly activeViewers: readonly { readonly name: string; readonly typing: boolean }[];
}

export interface InboxMacro {
  readonly id: string;
  readonly shortcut: string;
  readonly title: string;
  readonly body: string;
  readonly scope: "SHARED" | "PERSONAL";
}

export interface InboxAgent {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly online: boolean;
}
