import { z } from "zod";
import { CONVERSATION_PRIORITIES, CONVERSATION_STATUSES } from "@/types/domain";
import { ROLES } from "@/config/permissions";

export const registerDtoSchema = z
  .object({
    fullName: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(254),
    password: z
      .string()
      .min(8)
      .max(128)
      .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), {
        message: "Password must contain at least one letter and one number.",
      }),
    locale: z.enum(["fa", "en"]).optional(),
  })
  .strict();

export const loginDtoSchema = z
  .object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(128),
    locale: z.enum(["fa", "en"]).optional(),
  })
  .strict();

export const verifyOtpDtoSchema = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Verification code must be 6 digits."),
  })
  .strict();

export const forgotPasswordDtoSchema = z
  .object({
    email: z.string().trim().email().max(254),
    locale: z.enum(["fa", "en"]).optional(),
  })
  .strict();

export const resetPasswordDtoSchema = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/),
    newPassword: z
      .string()
      .min(8)
      .max(128)
      .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), {
        message: "Password must contain at least one letter and one number.",
      }),
  })
  .strict();

export const createWorkspaceDtoSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .min(2)
      .max(64),
    initialSiteName: z.string().trim().min(2).max(100).optional(),
    initialDomain: z.string().trim().max(253).optional(),
    enabledDeptKeys: z
      .array(z.enum(["sales", "technical", "billing", "courses", "general"]))
      .max(5)
      .optional(),
  })
  .strict();

export const createSiteDtoSchema = z
  .object({
    workspaceId: z.string().uuid(),
    name: z.string().trim().min(2).max(100),
    hostname: z.string().trim().min(3).max(253).optional(),
  })
  .strict();

export const departmentUpsertDtoSchema = z
  .object({
    workspaceId: z.string().uuid(),
    siteId: z.string().uuid(),
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(240).default(""),
    emoji: z.string().trim().min(1).max(8).default("✨"),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .default("#6366F1"),
    greetingMessage: z.string().trim().max(400).default(""),
    isEnabled: z.boolean().default(true),
    assignedAgentIds: z.array(z.string().uuid()).max(20).optional(),
  })
  .strict();

export const widgetConfigDtoSchema = z
  .object({
    brandHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    opacity: z.number().int().min(25).max(100),
    widgetTheme: z.enum(["dark", "light"]),
    launcherStyle: z.enum(["bubble", "squircle", "pill", "card", "tab"]),
    position: z.enum(["end", "start"]),
    offsetX: z.number().int().min(8).max(64).default(20),
    offsetY: z.number().int().min(8).max(64).default(20),
    borderRadius: z.number().int().min(8).max(28).default(22),
    headerTitle: z.string().trim().min(2).max(60),
    welcomeMessage: z.string().trim().min(2).max(240),
    enableDeptRouting: z.boolean(),
    enableOfflineForm: z.boolean(),
    enableAttachments: z.boolean(),
    enableTeamAvatars: z.boolean(),
    showBranding: z.boolean(),
  })
  .strict();

export const sendMessageDtoSchema = z
  .object({
    content: z.string().trim().min(1).max(8000),
    isInternalNote: z.boolean().default(false),
    idempotencyKey: z.string().uuid(),
  })
  .strict();

export const updateConversationDtoSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    status: z.enum(CONVERSATION_STATUSES).optional(),
    priority: z.enum(CONVERSATION_PRIORITIES).optional(),
    assignedAgentId: z.string().uuid().nullable().optional(),
    departmentId: z.string().uuid().nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(32)).max(15).optional(),
  })
  .strict();

export const inviteMemberDtoSchema = z
  .object({
    workspaceId: z.string().uuid(),
    siteId: z.string().uuid(),
    email: z.string().trim().email().max(254),
    role: z.enum(ROLES).refine((r) => r !== "OWNER", "Cannot directly invite as OWNER."),
  })
  .strict();

export const visitorMessageDtoSchema = z
  .object({
    conversationId: z.string().uuid().optional(),
    departmentId: z.string().uuid().optional(),
    content: z.string().trim().min(1).max(4000),
    idempotencyKey: z.string().uuid(),
    visitorName: z.string().trim().min(1).max(80).optional(),
    visitorEmail: z.string().trim().email().max(254).optional(),
    currentPageUrl: z.string().max(500).optional(),
  })
  .strict();

export type WidgetConfigDto = z.infer<typeof widgetConfigDtoSchema>;
