import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { isOriginAllowedForSite } from "@/lib/security/domain-validator";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function GET(req: NextRequest, context: { params: Promise<{ siteKey: string }> }) {
  const requestId = crypto.randomUUID();
  try {
    const { siteKey } = await context.params;
    if (!siteKey || !/^pk_(live|test)_[a-zA-Z0-9_-]{8,64}$/.test(siteKey)) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Widget site key not found.",
        statusCode: 404,
      });
    }

    const admin = createSupabaseAdminClient();
    const { data: site } = await admin
      .from("sites")
      .select("id, workspace_id, name, is_active, site_domains ( hostname, allow_subdomains )")
      .eq("site_key", siteKey)
      .eq("is_active", true)
      .maybeSingle();

    if (!site) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Widget site not found or inactive.",
        statusCode: 404,
      });
    }

    const rules = (Array.isArray(site.site_domains) ? site.site_domains : []) as Array<{
      hostname: string;
      allow_subdomains: boolean;
    }>;

    if (rules.length > 0) {
      const origin = req.headers.get("origin") ?? req.headers.get("referer");
      const allowed = isOriginAllowedForSite({
        originOrHost: origin,
        rules: rules.map((r) => ({
          hostname: r.hostname,
          allowSubdomains: r.allow_subdomains,
        })),
        allowLocalhostInDev: process.env.NODE_ENV !== "production",
      });

      if (!allowed) {
        throw new AppError({
          code: "FORBIDDEN",
          message: "Origin is not authorized for this widget.",
          statusCode: 403,
        });
      }
    }

    const { data: widgetConfig } = await admin
      .from("widget_configs")
      .select("published_config, published_version")
      .eq("site_id", site.id)
      .maybeSingle();

    const { data: departments } = await admin
      .from("departments")
      .select("id, slug, name, description, emoji, color, greeting_message")
      .eq("site_id", site.id)
      .eq("is_enabled", true)
      .order("sort_order", { ascending: true });

    return NextResponse.json(
      createSuccessResponse(
        {
          siteName: site.name,
          version: widgetConfig?.published_version ?? 1,
          config: widgetConfig?.published_config ?? null,
          departments: departments ?? [],
        },
        requestId,
      ),
      {
        headers: {
          "Cache-Control": "public, max-age=30, stale-while-revalidate=60",
        },
      },
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
