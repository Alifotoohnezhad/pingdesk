export interface RateLimitPolicy {
  readonly scope: string;
  readonly limit: number;
  readonly windowSeconds: number;
}

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly limit: number;
  readonly retryAfterSeconds: number;
}

export interface DistributedRateLimiter {
  consume(key: string, policy: RateLimitPolicy): Promise<RateLimitResult>;
}

/**
 * Named rate-limit policies enforced across Auth, OTP, Widget, and Dashboard endpoints.
 */
export const RATE_LIMIT_POLICIES = {
  AUTH_REGISTER_IP: { scope: "auth:register:ip", limit: 10, windowSeconds: 3600 },
  AUTH_LOGIN_IP: { scope: "auth:login:ip", limit: 20, windowSeconds: 900 },
  AUTH_LOGIN_ACCOUNT: { scope: "auth:login:account", limit: 10, windowSeconds: 900 },
  OTP_SEND_ACCOUNT: { scope: "otp:send:account", limit: 5, windowSeconds: 3600 },
  OTP_VERIFY_CHALLENGE: { scope: "otp:verify:challenge", limit: 5, windowSeconds: 300 },
  PASSWORD_RECOVERY_IP: { scope: "auth:recovery:ip", limit: 10, windowSeconds: 3600 },
  PASSWORD_RECOVERY_VERIFY_IP: { scope: "auth:recovery:verify:ip", limit: 10, windowSeconds: 900 },
  PASSWORD_RECOVERY_VERIFY_CHALLENGE: {
    scope: "auth:recovery:verify:challenge",
    limit: 5,
    windowSeconds: 300,
  },
  WIDGET_CONFIG_IP: { scope: "widget:config:ip", limit: 120, windowSeconds: 60 },
  WIDGET_CONVERSATION_VISITOR: { scope: "widget:conv:visitor", limit: 10, windowSeconds: 3600 },
  WIDGET_MESSAGE_VISITOR: { scope: "widget:msg:visitor", limit: 30, windowSeconds: 60 },
  WIDGET_STREAM_IP: { scope: "widget:stream:ip", limit: 30, windowSeconds: 60 },
  UPLOAD_TENANT: { scope: "upload:tenant", limit: 60, windowSeconds: 300 },
} as const satisfies Record<string, RateLimitPolicy>;

/**
 * Builds deterministic distributed rate-limit keys.
 */
export function buildRateLimitKey(policy: RateLimitPolicy, subject: string): string {
  const normalizedSubject = subject.trim().toLowerCase();
  return `pingdesk:rl:${policy.scope}:${normalizedSubject}`;
}
