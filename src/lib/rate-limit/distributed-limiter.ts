import "server-only";
import { getServerEnv } from "@/config/env.server";
import { logEvent } from "@/lib/logging/logger";
import {
  buildRateLimitKey,
  type DistributedRateLimiter,
  type RateLimitPolicy,
  type RateLimitResult,
} from "@/lib/rate-limit/rate-limiter";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Upstash Redis REST sliding-window rate limiter (atomic pipeline).
 */
class UpstashRedisRateLimiter implements DistributedRateLimiter {
  constructor(
    private readonly restUrl: string,
    private readonly restToken: string,
  ) {}

  async consume(key: string, policy: RateLimitPolicy): Promise<RateLimitResult> {
    const windowBucket = Math.floor(Date.now() / 1000 / policy.windowSeconds);
    const redisKey = `${key}:${windowBucket}`;

    const res = await fetch(`${this.restUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, policy.windowSeconds, "NX"],
      ]),
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Upstash Redis rate-limit HTTP ${res.status}`);
    }

    const body = (await res.json()) as Array<{ result?: number }>;
    const count = Number(body[0]?.result ?? 1);
    const allowed = count <= policy.limit;
    const nowSec = Math.floor(Date.now() / 1000);
    const windowEnd = (windowBucket + 1) * policy.windowSeconds;

    return {
      allowed,
      remaining: Math.max(0, policy.limit - count),
      limit: policy.limit,
      retryAfterSeconds: allowed ? 0 : Math.max(1, windowEnd - nowSec),
    };
  }
}

/**
 * PostgreSQL Atomic Sliding-Window Rate Limiter via Supabase RPC (distributed across serverless instances).
 */
class PostgresRpcRateLimiter implements DistributedRateLimiter {
  async consume(key: string, policy: RateLimitPolicy): Promise<RateLimitResult> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("consume_rate_limit_atomic", {
      p_bucket_key: key,
      p_limit: policy.limit,
      p_window_seconds: policy.windowSeconds,
    });

    if (error || !Array.isArray(data) || data.length === 0) {
      throw new Error(`PostgreSQL rate-limit RPC failed: ${error?.message ?? "empty"}`);
    }

    const row = data[0] as {
      allowed: boolean;
      remaining: number;
      retry_after_seconds: number;
    };
    return {
      allowed: Boolean(row.allowed),
      remaining: Number(row.remaining ?? 0),
      limit: policy.limit,
      retryAfterSeconds: Number(row.retry_after_seconds ?? 0),
    };
  }
}

/**
 * Resolves the active distributed rate limiter (Upstash Redis if configured, else PostgreSQL atomic RPC).
 * Zero in-memory Map fallback in production.
 */
export async function enforceRateLimit(
  policy: RateLimitPolicy,
  subject: string,
): Promise<RateLimitResult> {
  const env = getServerEnv();
  const key = buildRateLimitKey(policy, subject);

  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      const redis = new UpstashRedisRateLimiter(
        env.UPSTASH_REDIS_REST_URL,
        env.UPSTASH_REDIS_REST_TOKEN,
      );
      return await redis.consume(key, policy);
    } catch (err) {
      logEvent("warn", "rate_limit.redis_fallback_to_pg", { scope: policy.scope, err });
    }
  }

  // Fallback to distributed PostgreSQL RPC when Supabase is configured
  if (env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    const pg = new PostgresRpcRateLimiter();
    return pg.consume(key, policy);
  }

  // In unconfigured local dev/test without DB or Redis, allow explicitly only outside production
  if (env.NODE_ENV !== "production") {
    return { allowed: true, remaining: policy.limit, limit: policy.limit, retryAfterSeconds: 0 };
  }

  // Fail closed in production if no distributed store is reachable
  return { allowed: false, remaining: 0, limit: policy.limit, retryAfterSeconds: 60 };
}
