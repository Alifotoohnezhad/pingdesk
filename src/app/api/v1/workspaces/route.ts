import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { writeAuditLog } from "@/lib/security/audit-log";
import { normalizeHostname } from "@/lib/security/domain-validator";
import {
  assertMutationCsrf,
  extractClientIp,
  requireAuthenticatedUser,
} from "@/lib/security/server-auth";
import { generateSiteKey } from "@/lib/security/visitor-token";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createWorkspaceDtoSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

const DEFAULT_DEPARTMENTS = [
  {
    slug: "sales",
    name: "فروش و مشاوره خرید",
    description: "راهنمایی برای انتخاب پلن، تخفیف‌ها و ثبت سفارش",
    emoji: "💼",
    color: "#6366F1",
    is_default: true,
    is_enabled: true,
    sort_order: 1,
  },
  {
    slug: "technical",
    name: "پشتیبانی فنی و باگ",
    description: "رفع خطاهای سایت، نصب اسکریپت و مشکلات فنی",
    emoji: "🛠️",
    color: "#22D3EE",
    is_default: true,
    is_enabled: true,
    sort_order: 2,
  },
  {
    slug: "billing",
    name: "امور مالی و فاکتور",
    description: "پیگیری پرداخت‌ها، استرداد وجه و صدور فاکتور",
    emoji: "💳",
    color: "#10B981",
    is_default: true,
    is_enabled: true,
    sort_order: 3,
  },
  {
    slug: "courses",
    name: "مشاوره دوره‌ها و آموزش",
    description: "سوالات مربوط به سرفصل‌ها، دسترسی دوره و مدرک",
    emoji: "🎓",
    color: "#F59E0B",
    is_default: true,
    is_enabled: false,
    sort_order: 4,
  },
  {
    slug: "general",
    name: "پشتیبانی عمومی",
    description: "سایر سوالات، پیشنهادات و همکاری تجاری",
    emoji: "💬",
    color: "#A855F7",
    is_default: true,
    is_enabled: true,
    sort_order: 5,
  },
] as const;

export async function GET() {
  const requestId = crypto.randomUUID();
  try {
    const user = await requireAuthenticatedUser();
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase
      .from("workspace_members")
      .select(
        "role, status, workspaces ( id, name, slug, created_at, sites ( id, name, site_key, created_at ) )",
      )
      .eq("user_id", user.userId)
      .eq("status", "ACTIVE");

    if (error) {
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to load workspaces.",
        statusCode: 500,
      });
    }

    return NextResponse.json(createSuccessResponse(data ?? [], requestId));
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    assertMutationCsrf(req);
    const user = await requireAuthenticatedUser();
    const body: unknown = await req.json().catch(() => null);
    const parsed = createWorkspaceDtoSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "Invalid workspace details.",
        statusCode: 400,
      });
    }

    const admin = createSupabaseAdminClient();
    const { data: workspace, error: wsErr } = await admin
      .from("workspaces")
      .insert({
        name: parsed.data.name,
        slug: parsed.data.slug,
        owner_user_id: user.userId,
      })
      .select("id, name, slug")
      .single();

    if (wsErr || !workspace) {
      throw new AppError({
        code: "CONFLICT",
        message: "Workspace slug is already in use.",
        statusCode: 409,
      });
    }

    await admin.from("workspace_members").insert({
      workspace_id: workspace.id,
      user_id: user.userId,
      role: "OWNER",
      status: "ACTIVE",
    });

    await admin.from("workspace_subscriptions").insert({
      workspace_id: workspace.id,
      plan_code: "FREE",
      status: "ACTIVE",
    });

    const siteKey = generateSiteKey("live");
    const { data: site } = await admin
      .from("sites")
      .insert({
        workspace_id: workspace.id,
        name: parsed.data.initialSiteName ?? `${parsed.data.name} Main Site`,
        site_key: siteKey,
      })
      .select("id, name, site_key")
      .single();

    if (site) {
      await admin.from("site_members").insert({
        workspace_id: workspace.id,
        site_id: site.id,
        user_id: user.userId,
        role: "OWNER",
        status: "ACTIVE",
      });

      const normalizedHost = parsed.data.initialDomain
        ? normalizeHostname(parsed.data.initialDomain)
        : null;
      if (normalizedHost) {
        await admin.from("site_domains").insert({
          workspace_id: workspace.id,
          site_id: site.id,
          hostname: normalizedHost,
          allow_subdomains: false,
        });
      }

      await admin.from("departments").insert(
        DEFAULT_DEPARTMENTS.map((d) => ({
          workspace_id: workspace.id,
          site_id: site.id,
          ...d,
        })),
      );

      await admin.from("widget_configs").insert({
        workspace_id: workspace.id,
        site_id: site.id,
      });
    }

    await writeAuditLog({
      workspaceId: workspace.id as string,
      actorUserId: user.userId,
      action: "workspace.created",
      resourceType: "workspace",
      resourceId: workspace.id as string,
      ipAddress: extractClientIp(req),
    });

    return NextResponse.json(createSuccessResponse({ workspace, site }, requestId), {
      status: 201,
    });
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
