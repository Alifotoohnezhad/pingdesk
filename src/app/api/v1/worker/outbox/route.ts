import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/config/env.server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import {
  OutboxProcessingError,
  processOutboxBatch,
  verifyCronSecret,
} from "@/lib/outbox/processors";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handleWorkerInvocation(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    const env = getServerEnv();
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

    // Strictly reject secrets passed via URL query string (even if Authorization header is also set)
    if (
      req.nextUrl.searchParams.has("secret") ||
      req.nextUrl.searchParams.has("token") ||
      req.nextUrl.searchParams.has("cron_secret")
    ) {
      throw new AppError({
        code: "UNAUTHORIZED",
        message: "Worker credentials must only be provided via the Authorization Bearer header.",
        statusCode: 401,
      });
    }

    // Never accept secret via URL query string; strictly require Bearer header
    if (!verifyCronSecret(token, env.WORKER_CRON_SECRET)) {
      throw new AppError({
        code: "UNAUTHORIZED",
        message: "Invalid worker credentials.",
        statusCode: 401,
      });
    }

    const admin = createSupabaseAdminClient();
    const summary = await processOutboxBatch({
      admin,
      workerId: `http-worker-${requestId.slice(0, 8)}`,
      batchSize: 20,
      leaseSeconds: 300,
    });

    return NextResponse.json(createSuccessResponse(summary, requestId), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof OutboxProcessingError) {
      const safe = toSafeApiError(
        new AppError({
          code: "INTERNAL_ERROR",
          message: "Failed to process outbox batch.",
          statusCode: 500,
        }),
        requestId,
      );
      return NextResponse.json(safe.body, {
        status: safe.statusCode,
        headers: { "Cache-Control": "no-store" },
      });
    }
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, {
      status: safe.statusCode,
      headers: { "Cache-Control": "no-store" },
    });
  }
}

/**
 * Vercel Cron invokes configured cron paths via HTTP GET with `Authorization: Bearer <secret>`.
 */
export async function GET(req: NextRequest) {
  return handleWorkerInvocation(req);
}

/**
 * Supports external authenticated schedulers or manual operational triggers via HTTP POST.
 */
export async function POST(req: NextRequest) {
  return handleWorkerInvocation(req);
}
