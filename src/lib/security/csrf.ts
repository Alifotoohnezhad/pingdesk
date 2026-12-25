const SAFE_HTTP_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL_OR_SLASH_PATTERN = /(?:%2f|%5c|%00|%09|%0a|%0d)/i;

/**
 * Distinguishes safe read-only HTTP methods from state-changing methods requiring CSRF checks.
 * Unknown methods fail closed (treated as unsafe).
 */
export function isUnsafeHttpMethod(method: string): boolean {
  const normalized = method.trim().toUpperCase();
  if (!normalized) return true;
  return !SAFE_HTTP_METHODS.has(normalized);
}

export function normalizeOrigin(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.toLowerCase() === "null") return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Validates cookie-authenticated state-changing requests against explicitly configured trusted origins.
 * Uses Sec-Fetch-Site as an additional rejection signal (cross-site -> deny), never as a standalone allow.
 */
export function isTrustedMutationOrigin(params: {
  method?: string;
  originHeader: string | null;
  refererHeader: string | null;
  secFetchSiteHeader?: string | null;
  allowedOrigins: readonly string[];
}): boolean {
  if (params.method !== undefined && !isUnsafeHttpMethod(params.method)) {
    return true;
  }

  // Additional defense-in-depth signal: modern browsers explicitly mark cross-site fetches
  const fetchSite = params.secFetchSiteHeader?.trim().toLowerCase();
  if (fetchSite === "cross-site") {
    return false;
  }

  const normalizedAllowed = new Set<string>();
  for (const origin of params.allowedOrigins) {
    const norm = normalizeOrigin(origin);
    if (norm) normalizedAllowed.add(norm);
  }
  if (normalizedAllowed.size === 0) return false;

  if (params.originHeader !== null && params.originHeader !== "") {
    const originNorm = normalizeOrigin(params.originHeader);
    return originNorm !== null && normalizedAllowed.has(originNorm);
  }

  if (params.refererHeader !== null && params.refererHeader !== "") {
    const refererNorm = normalizeOrigin(params.refererHeader);
    return refererNorm !== null && normalizedAllowed.has(refererNorm);
  }

  // Missing both Origin and Referer on unsafe mutation -> fail closed
  return false;
}

/**
 * Hardened Open Redirect sanitizer permitting only safe relative internal application paths.
 * Blocks protocol-relative URLs, backslashes, control characters, external schemes, and encoded bypasses.
 */
export function sanitizeRedirectPath(rawPath: string | null | undefined, fallback = "/"): string {
  if (!rawPath) return fallback;
  if (CONTROL_CHAR_PATTERN.test(rawPath)) return fallback;

  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.includes("\\")) return fallback;
  if (ENCODED_TRAVERSAL_OR_SLASH_PATTERN.test(trimmed)) return fallback;

  // Reject decoded alternative-form bypasses
  try {
    const decoded = decodeURIComponent(trimmed);
    if (
      CONTROL_CHAR_PATTERN.test(decoded) ||
      decoded.includes("\\") ||
      decoded.startsWith("//") ||
      /^\/[a-z][a-z0-9+.-]*:/i.test(decoded)
    ) {
      return fallback;
    }
  } catch {
    return fallback;
  }

  // Canonical URL parsing check against a synthetic internal origin
  try {
    const syntheticOrigin = "https://pingdesk.internal";
    const parsed = new URL(trimmed, syntheticOrigin);
    if (
      parsed.origin !== syntheticOrigin ||
      parsed.protocol !== "https:" ||
      parsed.hostname !== "pingdesk.internal" ||
      parsed.username !== "" ||
      parsed.password !== "" ||
      !parsed.pathname.startsWith("/") ||
      parsed.pathname.startsWith("//")
    ) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
