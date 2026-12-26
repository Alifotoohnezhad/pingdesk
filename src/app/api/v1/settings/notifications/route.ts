import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { assertMutationCsrf, requireAuthenticatedUser } from "@/lib/security/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const updateNotificationPrefsSchema = z
  .object({
    inAppEnabled: z.boolean(),
    emailEnabled: z.boolean(),
    browserPushEnabled: z.boolean().optional(),
    mutedEventTypes: z.array(z.string().trim().min(1).max(64)).max(20).optional(),
  })
  .strict();

export async function GET() {
  const requestId = crypto.randomUUID();
  try {
    const user = await requireAuthenticatedUser();
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("notification_preferences")
      .select(
        "user_id, in_app_enabled, email_enabled, browser_push_enabled, muted_event_types, updated_at",
      )
      .eq("user_id", user.userId)
      .maybeSingle();

    if (error) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to load notification preferences.",
        statusCode: 500,
      });
    }

    const prefs = data
      ? {
          inAppEnabled: Boolean(data.in_app_enabled),
          emailEnabled: Boolean(data.email_enabled),
          browserPushEnabled: Boolean(data.browser_push_enabled),
          mutedEventTypes: Array.isArray(data.muted_event_types)
            ? (data.muted_event_types as string[])
            : [],
          updatedAt: (data.updated_at as string | null) ?? null,
        }
      : {
          inAppEnabled: true,
          emailEnabled: true,
          browserPushEnabled: false,
          mutedEventTypes: [] as string[],
          updatedAt: null,
        };

    return NextResponse.json(createSuccessResponse(prefs, requestId), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}

export async function PUT(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const user = await requireAuthenticatedUser();
    const body: unknown = await req.json().catch(() => null);
    const parsed = updateNotificationPrefsSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid notification preferences payload.",
        statusCode: 400,
      });
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("notification_preferences")
      .upsert(
        {
          user_id: user.userId,
          in_app_enabled: parsed.data.inAppEnabled,
          email_enabled: parsed.data.emailEnabled,
          browser_push_enabled: parsed.data.browserPushEnabled ?? false,
          muted_event_types: parsed.data.mutedEventTypes ?? [],
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      )
      .select("in_app_enabled, email_enabled, browser_push_enabled, muted_event_types, updated_at")
      .single();

    if (error || !data) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to persist notification preferences.",
        statusCode: 500,
      });
    }

    return NextResponse.json(
      createSuccessResponse(
        {
          inAppEnabled: Boolean(data.in_app_enabled),
          emailEnabled: Boolean(data.email_enabled),
          browserPushEnabled: Boolean(data.browser_push_enabled),
          mutedEventTypes: Array.isArray(data.muted_event_types)
            ? (data.muted_event_types as string[])
            : [],
          updatedAt: data.updated_at,
        },
        requestId,
      ),
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
