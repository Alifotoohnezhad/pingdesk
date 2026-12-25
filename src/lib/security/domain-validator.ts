/**
 * Normalizes and validates customer website hostnames for widget domain restrictions (site_domains).
 * Supports exact hostname matching, explicit subdomain opt-in, IDN punycode, and dev localhost.
 */
export function normalizeHostname(rawInput: string): string | null {
  const trimmed = rawInput.trim().toLowerCase();
  if (!trimmed) return null;

  try {
    const withProto = trimmed.includes("://") ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
    if (!host || host.length > 253) return null;
    if (!/^[a-z0-9.-]+$/.test(host)) return null;
    return host;
  } catch {
    return null;
  }
}

export interface AllowedDomainRule {
  readonly hostname: string;
  readonly allowSubdomains: boolean;
}

export function isOriginAllowedForSite(params: {
  originOrHost: string | null;
  rules: readonly AllowedDomainRule[];
  allowLocalhostInDev?: boolean;
}): boolean {
  if (!params.originOrHost) return false;
  const candidateHost = normalizeHostname(params.originOrHost);
  if (!candidateHost) return false;

  if (
    params.allowLocalhostInDev &&
    (candidateHost === "localhost" || candidateHost === "127.0.0.1")
  ) {
    return true;
  }

  for (const rule of params.rules) {
    const ruleHost = normalizeHostname(rule.hostname);
    if (!ruleHost) continue;
    if (candidateHost === ruleHost) return true;
    if (rule.allowSubdomains && candidateHost.endsWith(`.${ruleHost}`)) {
      return true;
    }
  }
  return false;
}

/**
 * Builds a strict CSP frame-ancestors directive from verified site_domains.
 * Fails closed to 'none' when no domains are authorized.
 */
export function buildWidgetFrameAncestors(
  rules: readonly AllowedDomainRule[],
  allowLocalhostInDev = false,
): string {
  const sources = new Set<string>();
  for (const rule of rules) {
    const host = normalizeHostname(rule.hostname);
    if (!host) continue;
    sources.add(`https://${host}`);
    if (rule.allowSubdomains) {
      sources.add(`https://*.${host}`);
    }
  }
  if (allowLocalhostInDev) {
    sources.add("http://localhost:*");
    sources.add("http://127.0.0.1:*");
  }
  if (sources.size === 0) return "frame-ancestors 'none'";
  return `frame-ancestors 'self' ${Array.from(sources).join(" ")}`;
}
