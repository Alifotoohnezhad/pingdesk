import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { assertMutationCsrf, requireAuthenticatedUser } from "@/lib/security/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const markReadSchema = z
  .object({
    notificationIds: z.array(z.string().uuid()).min(1).max(100),
  })
  .strict();

export async function GET() {
  const requestId = crypto.randomUUID();
  try {
    const user = await requireAuthenticatedUser();
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("notifications")
      .select("id, event_type, title, body, link_path, read_at, created_at")
      .eq("user_id", user.userId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to load notifications.",
        statusCode: 500,
      });
    }

    return NextResponse.json(createSuccessResponse(data ?? [], requestId));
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
    const parsed = markReadSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid notification ids.",
        statusCode: 400,
      });
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", user.userId)
      .in("id", parsed.data.notificationIds);

    if (error) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to mark notifications as read.",
        statusCode: 500,
      });
    }

    return NextResponse.json(createSuccessResponse({ updated: true }, requestId));
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
