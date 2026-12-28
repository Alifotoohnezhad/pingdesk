import { buildWidgetFrameAncestors, type AllowedDomainRule } from "@/lib/security/domain-validator";

const SITE_KEY_PATTERN = /^pk_(live|test)_[a-zA-Z0-9_-]{8,64}$/;

export interface WidgetCspDomainFetcher {
  fetchActiveSiteDomains(siteKey: string): Promise<{
    readonly siteActive: boolean;
    readonly rules: readonly AllowedDomainRule[];
  }>;
}

/**
 * Builds the complete Content-Security-Policy header for an embedded /widget/[siteKey] document.
 * NEVER trusts client-supplied Origin or Referer headers when assembling frame-ancestors.
 * Always fails closed to `frame-ancestors 'none'` for invalid, inactive, paused, archived,
 * or unconfigured sites.
 */
export function buildWidgetDocumentCspHeader(params: {
  readonly frameAncestorsDirective: string;
  readonly isProd: boolean;
}): string {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    params.frameAncestorsDirective,
    "object-src 'none'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' https://fonts.gstatic.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    `script-src 'self' 'unsafe-inline'${params.isProd ? "" : " 'unsafe-eval'"}`,
    "connect-src 'self'",
  ].join("; ");
}

/**
 * Resolves the authoritative per-site CSP header from registered `site_domains`
 * via server-side Supabase RPC (`get_widget_embed_csp_domains`).
 */
export async function resolveWidgetDocumentCsp(params: {
  readonly siteKey: string | null;
  readonly isProd: boolean;
  readonly fetcher?: WidgetCspDomainFetcher;
}): Promise<{
  readonly csp: string;
  readonly frameAncestors: string;
  readonly siteActive: boolean;
}> {
  const failClosed = () => {
    const frameAncestors = "frame-ancestors 'none'";
    return {
      csp: buildWidgetDocumentCspHeader({
        frameAncestorsDirective: frameAncestors,
        isProd: params.isProd,
      }),
      frameAncestors,
      siteActive: false,
    };
  };

  if (!params.siteKey || !SITE_KEY_PATTERN.test(params.siteKey)) {
    return failClosed();
  }

  try {
    const fetcher = params.fetcher ?? createSupabaseWidgetDomainFetcher();
    if (!fetcher) {
      return failClosed();
    }

    const result = await fetcher.fetchActiveSiteDomains(params.siteKey);
    if (!result.siteActive) {
      return failClosed();
    }

    const frameAncestors = buildWidgetFrameAncestors(result.rules, !params.isProd);
    return {
      csp: buildWidgetDocumentCspHeader({
        frameAncestorsDirective: frameAncestors,
        isProd: params.isProd,
      }),
      frameAncestors,
      siteActive: true,
    };
  } catch {
    return failClosed();
  }
}

/**
 * Edge/Node-compatible server-side fetcher using Supabase REST RPC with service_role key.
 * Never exposed to client bundles; fails closed when credentials are missing or RPC errors.
 */
function createSupabaseWidgetDomainFetcher(): WidgetCspDomainFetcher | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }

  return {
    async fetchActiveSiteDomains(siteKey: string) {
      const endpoint = `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/rpc/get_widget_embed_csp_domains`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ p_site_key: siteKey }),
        cache: "no-store",
        signal: AbortSignal.timeout(3500),
      });

      if (!res.ok) {
        return { siteActive: false, rules: [] };
      }

      const rows = (await res.json()) as Array<{
        site_active?: boolean;
        allowed_domains?: Array<{ hostname?: string; allowSubdomains?: boolean }>;
      }>;
      const first = Array.isArray(rows) ? rows[0] : null;
      if (!first || first.site_active !== true) {
        return { siteActive: false, rules: [] };
      }

      const rawDomains = Array.isArray(first.allowed_domains) ? first.allowed_domains : [];
      const rules: AllowedDomainRule[] = [];
      for (const item of rawDomains) {
        if (typeof item?.hostname === "string" && item.hostname.trim().length > 0) {
          rules.push({
            hostname: item.hostname,
            allowSubdomains: Boolean(item.allowSubdomains),
          });
        }
      }

      return { siteActive: true, rules };
    },
  };
}
