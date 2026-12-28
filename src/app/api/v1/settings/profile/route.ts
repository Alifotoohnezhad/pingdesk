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

const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(80).optional(),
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

    return NextResponse.json(
      createSuccessResponse(
        {
          id: data.id,
          email: data.email,
          full_name: data.full_name,
          avatar_url: avatarUrl,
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

    if (parsed.data.newPassword) {
      const { error: pwdErr } = await supabase.auth.updateUser({
        password: parsed.data.newPassword,
      });
      if (pwdErr) {
        throw new AppError({
          code: "BAD_REQUEST",
          message: "Unable to update password.",
          statusCode: 400,
        });
      }
      await writeAuditLog({
        actorUserId: user.userId,
        action: "auth.password_changed",
        resourceType: "user",
        resourceId: user.userId,
        ipAddress: extractClientIp(req),
      });
    }

    return NextResponse.json(createSuccessResponse({ updated: true }, requestId));
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
