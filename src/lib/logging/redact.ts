const SENSITIVE_KEY_PATTERN =
  /(pass(word)?|otp|token|secret|authorization|cookie|set-cookie|apikey|api_key|service_role|private_key|session|credential|signature|x-api-key)/i;

const SENSITIVE_QUERY_PARAM_PATTERN =
  /(token|key|apikey|api_key|secret|password|pass|otp|code|signature|sig|auth|session)/i;

export function redactStringValue(input: string): string {
  // Redact Authorization schemes (Bearer / Basic)
  let out = input.replace(
    /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi,
    (_m, scheme: string) => `${scheme} [REDACTED]`,
  );

  // Redact inline cookie assignments for known auth cookies
  out = out.replace(
    /\b(pd_otp_challenge|sb-[a-z0-9_-]+-auth-token(?:\.\d+)?)\s*=\s*[^;\s]+/gi,
    (_m, name: string) => `${name}=[REDACTED]`,
  );

  // Redact URL credentials and sensitive query parameters
  out = out.replace(/https?:\/\/[^\s"'<>]+/gi, (rawUrl) => {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.username || parsed.password) {
        parsed.username = "REDACTED";
        parsed.password = "REDACTED";
      }
      for (const [paramKey] of Array.from(parsed.searchParams.entries())) {
        if (SENSITIVE_QUERY_PARAM_PATTERN.test(paramKey)) {
          parsed.searchParams.set(paramKey, "REDACTED");
        }
      }
      return parsed.toString();
    } catch {
      return rawUrl;
    }
  });

  return out;
}

export function redactSensitiveData(
  value: unknown,
  depth = 0,
  seen: WeakSet<object> = new WeakSet<object>(),
  isProd = process.env.NODE_ENV === "production",
): unknown {
  if (depth > 8) return "[MAX_DEPTH]";
  if (value === null || value === undefined) return value;

  if (typeof value === "string") {
    return redactStringValue(value);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (typeof value !== "object") {
    return "[UNSERIALIZABLE]";
  }

  if (seen.has(value)) {
    return "[CIRCULAR]";
  }
  seen.add(value);

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value instanceof URL) {
    return redactStringValue(value.toString());
  }

  if (value instanceof Error) {
    const base: Record<string, unknown> = {
      name: value.name,
      message: redactStringValue(value.message),
    };
    if (!isProd && value.stack) {
      base.stack = redactStringValue(value.stack);
    }
    if ("cause" in value && value.cause !== undefined) {
      base.cause = redactSensitiveData(value.cause, depth + 1, seen, isProd);
    }
    return base;
  }

  if (typeof Headers !== "undefined" && value instanceof Headers) {
    const out: Record<string, unknown> = {};
    value.forEach((headerVal, headerKey) => {
      out[headerKey] = SENSITIVE_KEY_PATTERN.test(headerKey)
        ? "[REDACTED]"
        : redactStringValue(headerVal);
    });
    return out;
  }

  if (value instanceof Map) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of value.entries()) {
      const keyStr = String(k);
      out[keyStr] = SENSITIVE_KEY_PATTERN.test(keyStr)
        ? "[REDACTED]"
        : redactSensitiveData(v, depth + 1, seen, isProd);
    }
    return out;
  }

  if (value instanceof Set) {
    return Array.from(value.values()).map((item) =>
      redactSensitiveData(item, depth + 1, seen, isProd),
    );
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, depth + 1, seen, isProd));
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      out[k] = "[REDACTED]";
    } else {
      out[k] = redactSensitiveData(v, depth + 1, seen, isProd);
    }
  }
  return out;
}
