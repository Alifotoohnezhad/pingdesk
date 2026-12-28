import "server-only";
import { z } from "zod";

const EMAIL_FROM_PATTERN =
  /^(?:[^<>@\r\n]+<\s*[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+\s*>|[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+)$/;

const WEAK_SECRET_PATTERNS = [
  /^replace[-_ ]?with/i,
  /^changeme/i,
  /^placeholder/i,
  /^secret/i,
  /^test[-_ ]?secret/i,
];

function isStrongSecret(value: string): boolean {
  if (value.length < 32) return false;
  if (WEAK_SECRET_PATTERNS.some((pattern) => pattern.test(value.trim()))) {
    return false;
  }
  const uniqueChars = new Set(value).size;
  return uniqueChars >= 8;
}

function extractEmailDomain(emailFrom: string): string | null {
  const match = emailFrom.match(/<([^<>]+)>/);
  const address = (match?.[1] ?? emailFrom).trim().toLowerCase();
  const atIdx = address.lastIndexOf("@");
  if (atIdx < 1) return null;
  return address.slice(atIdx + 1);
}

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
    NEXT_PUBLIC_APP_NAME: z.string().min(1).default("PingDesk"),
    NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
    OTP_HMAC_SECRET: z.string().min(32).optional(),
    VISITOR_TOKEN_HMAC_SECRET: z.string().min(32).optional(),
    RESEND_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM: z
      .string()
      .min(5)
      .refine((v) => EMAIL_FROM_PATTERN.test(v.trim()), {
        message: "EMAIL_FROM must be a valid email or 'Display Name <email@domain.tld>' format.",
      })
      .default("PingDesk Security <security@pingdesk.local>"),
    UPSTASH_REDIS_REST_URL: z.string().url().or(z.literal("")).optional(),
    UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
    WORKER_CRON_SECRET: z.string().min(32).optional(),
    ATTACHMENTS_ANTIVIRUS_ENABLED: z.enum(["true", "false"]).optional().default("false"),
  })
  .superRefine((data, ctx) => {
    // Upstash URL and Token must always be configured as a complete pair
    const hasRedisUrl = Boolean(data.UPSTASH_REDIS_REST_URL?.trim());
    const hasRedisToken = Boolean(data.UPSTASH_REDIS_REST_TOKEN?.trim());
    if (hasRedisUrl !== hasRedisToken) {
      ctx.addIssue({
        code: "custom",
        path: [hasRedisUrl ? "UPSTASH_REDIS_REST_TOKEN" : "UPSTASH_REDIS_REST_URL"],
        message: "UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be provided together.",
      });
    }

    // Validate secret strength whenever provided
    const secretFields = [
      "OTP_HMAC_SECRET",
      "VISITOR_TOKEN_HMAC_SECRET",
      "WORKER_CRON_SECRET",
    ] as const;
    for (const field of secretFields) {
      const val = data[field];
      if (val !== undefined && !isStrongSecret(val)) {
        ctx.addIssue({
          code: "custom",
          path: [field],
          message: `${field} must be >= 32 chars, non-placeholder, and have sufficient entropy.`,
        });
      }
    }

    if (data.NODE_ENV === "production") {
      if (!data.NEXT_PUBLIC_APP_URL.startsWith("https://")) {
        ctx.addIssue({
          code: "custom",
          path: ["NEXT_PUBLIC_APP_URL"],
          message: "NEXT_PUBLIC_APP_URL must use https:// in production.",
        });
      }

      const requiredInProd = [
        "NEXT_PUBLIC_SUPABASE_URL",
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
        "SUPABASE_SERVICE_ROLE_KEY",
        "OTP_HMAC_SECRET",
        "VISITOR_TOKEN_HMAC_SECRET",
        "RESEND_API_KEY",
        "WORKER_CRON_SECRET",
      ] as const;

      for (const key of requiredInProd) {
        if (!data[key]) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `Missing required production environment variable: ${key}`,
          });
        }
      }

      const emailDomain = extractEmailDomain(data.EMAIL_FROM);
      if (
        !emailDomain ||
        emailDomain.endsWith(".local") ||
        emailDomain === "localhost" ||
        emailDomain === "example.com" ||
        emailDomain === "yourdomain.com"
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["EMAIL_FROM"],
          message:
            "EMAIL_FROM must use a real verified production domain (not .local/example.com).",
        });
      }
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(raw: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid server environment configuration: ${issues}`);
  }
  return result.data;
}

export function getServerEnv(): ServerEnv {
  return parseServerEnv(process.env);
}
