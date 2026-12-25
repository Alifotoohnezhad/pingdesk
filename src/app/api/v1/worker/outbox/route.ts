import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/config/env.server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { logEvent } from "@/lib/logging/logger";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export function computeBackoffDelayMs(attempt: number): number {
  const baseMs = 5_000;
  const maxMs = 30 * 60 * 1000;
  const exponential = Math.min(maxMs, baseMs * Math.pow(2, Math.max(0, attempt - 1)));
  const jitter = Math.floor(exponential * 0.2 * Math.random());
  return exponential + jitter;
}

function verifyCronSecret(provided: string | null, expected: string | undefined): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    const env = getServerEnv();
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

    if (!verifyCronSecret(token, env.WORKER_CRON_SECRET)) {
      throw new AppError({
        code: "UNAUTHORIZED",
        message: "Invalid worker credentials.",
        statusCode: 401,
      });
    }

    const admin = createSupabaseAdminClient();
    const { data: claimed, error: claimErr } = await admin.rpc("claim_outbox_events", {
      p_batch_size: 20,
    });

    if (claimErr) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to claim outbox events.",
        statusCode: 500,
      });
    }

    const events = (Array.isArray(claimed) ? claimed : []) as Array<{
      id: string;
      event_type: string;
      payload: Record<string, unknown>;
      attempts: number;
      max_attempts: number;
    }>;

    let completed = 0;
    let deadLettered = 0;

    for (const evt of events) {
      try {
        logEvent("info", "outbox.processing", {
          eventId: evt.id,
          eventType: evt.event_type,
          attempt: evt.attempts,
        });

        await admin
          .from("outbox_events")
          .update({
            status: "COMPLETED",
            processed_at: new Date().toISOString(),
          })
          .eq("id", evt.id);

        completed += 1;
      } catch (err) {
        const nextStatus = evt.attempts >= evt.max_attempts ? "DEAD_LETTER" : "PENDING";
        const nextRunAt = new Date(Date.now() + computeBackoffDelayMs(evt.attempts)).toISOString();

        await admin
          .from("outbox_events")
          .update({
            status: nextStatus,
            next_run_at: nextRunAt,
            last_error: err instanceof Error ? err.message.slice(0, 240) : "Unknown error",
          })
          .eq("id", evt.id);

        if (nextStatus === "DEAD_LETTER") deadLettered += 1;
      }
    }

    return NextResponse.json(
      createSuccessResponse({ claimed: events.length, completed, deadLettered }, requestId),
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
