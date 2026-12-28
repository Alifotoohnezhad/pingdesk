import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { writeAuditLog } from "@/lib/security/audit-log";
import {
  assertMutationCsrf,
  extractClientIp,
  requireAuthenticatedUser,
} from "@/lib/security/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const VALID_WORKDAYS = ["sat", "sun", "mon", "tue", "wed", "thu", "fri"] as const;

const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(80).optional(),
    jobTitle: z.string().trim().max(80).optional(),
    bio: z.string().trim().max(300).optional(),
    phoneExt: z.string().trim().max(30).optional(),
    chatSignature: z.string().trim().max(160).optional(),
    timezone: z.string().trim().min(2).max(60).optional(),
    shiftStart: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .optional(),
    shiftEnd: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .optional(),
    workdays: z.array(z.enum(VALID_WORKDAYS)).max(7).optional(),
    maxConcurrentChats: z.number().int().min(1).max(20).optional(),
    locale: z.enum(["fa", "en"]).optional(),
    theme: z.enum(["dark", "light"]).optional(),
    newPassword: z
      .string()
      .min(8)
      .max(128)
      .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), {
        message: "Password must contain at least one letter and one number.",
      })
      .optional(),
  })
  .strict();

export async function GET() {
  const requestId = crypto.randomUUID();
  try {
    const user = await requireAuthenticatedUser();
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, avatar_path, locale, theme, updated_at")
      .eq("id", user.userId)
      .single();

    if (error) {
      throw new AppError({ code: "NOT_FOUND", message: "Profile not found.", statusCode: 404 });
    }

    let avatarUrl: string | null = null;
    if (typeof data.avatar_path === "string" && data.avatar_path.trim().length > 0) {
      if (data.avatar_path.startsWith("https://")) {
        avatarUrl = data.avatar_path;
      } else {
        const signed = await supabase.storage
          .from("attachments")
          .createSignedUrl(data.avatar_path, 3600);
        if (!signed.error && signed.data?.signedUrl) {
          avatarUrl = signed.data.signedUrl;
        }
      }
    }

    const { data: authData } = await supabase.auth.getUser();
    const metadata = authData.user?.user_metadata ?? {};

    return NextResponse.json(
      createSuccessResponse(
        {
          id: data.id,
          email: data.email,
          full_name: data.full_name,
          avatar_url: avatarUrl,
          job_title: typeof metadata.job_title === "string" ? metadata.job_title : "",
          bio: typeof metadata.bio === "string" ? metadata.bio : "",
          phone_ext: typeof metadata.phone_ext === "string" ? metadata.phone_ext : "",
          chat_signature:
            typeof metadata.chat_signature === "string" ? metadata.chat_signature : "",
          timezone: typeof metadata.timezone === "string" ? metadata.timezone : "Asia/Tehran",
          shift_start: typeof metadata.shift_start === "string" ? metadata.shift_start : "09:00",
          shift_end: typeof metadata.shift_end === "string" ? metadata.shift_end : "18:00",
          workdays: Array.isArray(metadata.workdays)
            ? metadata.workdays
            : ["sat", "sun", "mon", "tue", "wed"],
          max_concurrent_chats:
            typeof metadata.max_concurrent_chats === "number" ? metadata.max_concurrent_chats : 6,
          locale: data.locale,
          theme: data.theme,
          updated_at: data.updated_at,
        },
        requestId,
      ),
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}

export async function PATCH(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const user = await requireAuthenticatedUser();
    const body: unknown = await req.json().catch(() => null);
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid profile update payload.",
        statusCode: 400,
      });
    }

    const supabase = await createSupabaseServerClient();
    const patch: Record<string, unknown> = {};
    if (parsed.data.fullName !== undefined) patch["full_name"] = parsed.data.fullName;
    if (parsed.data.locale !== undefined) patch["locale"] = parsed.data.locale;
    if (parsed.data.theme !== undefined) patch["theme"] = parsed.data.theme;

    if (Object.keys(patch).length > 0) {
      const { error } = await supabase.from("profiles").update(patch).eq("id", user.userId);
      if (error) {
        throw new AppError({
          code: "INTERNAL_ERROR",
          message: "Failed to update profile.",
          statusCode: 500,
        });
      }
    }

    const authMetaPatch: Record<string, unknown> = {};
    if (parsed.data.fullName !== undefined) authMetaPatch["full_name"] = parsed.data.fullName;
    if (parsed.data.jobTitle !== undefined) authMetaPatch["job_title"] = parsed.data.jobTitle;
    if (parsed.data.bio !== undefined) authMetaPatch["bio"] = parsed.data.bio;
    if (parsed.data.phoneExt !== undefined) authMetaPatch["phone_ext"] = parsed.data.phoneExt;
    if (parsed.data.chatSignature !== undefined) {
      authMetaPatch["chat_signature"] = parsed.data.chatSignature;
    }
    if (parsed.data.timezone !== undefined) authMetaPatch["timezone"] = parsed.data.timezone;
    if (parsed.data.shiftStart !== undefined) authMetaPatch["shift_start"] = parsed.data.shiftStart;
    if (parsed.data.shiftEnd !== undefined) authMetaPatch["shift_end"] = parsed.data.shiftEnd;
    if (parsed.data.workdays !== undefined) authMetaPatch["workdays"] = parsed.data.workdays;
    if (parsed.data.maxConcurrentChats !== undefined) {
      authMetaPatch["max_concurrent_chats"] = parsed.data.maxConcurrentChats;
    }

    if (parsed.data.newPassword || Object.keys(authMetaPatch).length > 0) {
      const { error: authUpdateErr } = await supabase.auth.updateUser({
        ...(parsed.data.newPassword ? { password: parsed.data.newPassword } : {}),
        ...(Object.keys(authMetaPatch).length > 0 ? { data: authMetaPatch } : {}),
      });
      if (authUpdateErr) {
        throw new AppError({
          code: "BAD_REQUEST",
          message: parsed.data.newPassword
            ? "Unable to update password."
            : "Unable to update profile metadata.",
          statusCode: 400,
        });
      }
      if (parsed.data.newPassword) {
        await writeAuditLog({
          actorUserId: user.userId,
          action: "auth.password_changed",
          resourceType: "user",
          resourceId: user.userId,
          ipAddress: extractClientIp(req),
        });
      }
    }

    return NextResponse.json(createSuccessResponse({ updated: true }, requestId));
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
