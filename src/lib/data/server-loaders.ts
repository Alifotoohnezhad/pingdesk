import "server-only";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Locale } from "@/types/domain";
import type { WidgetConfigDto } from "@/lib/validation/schemas";

export interface ServerUserProfile {
  readonly fullName: string;
  readonly email: string;
  readonly authenticated: boolean;
}

export interface LandingIsrData {
  readonly supportedFrameworksCount: number;
  readonly widgetBundleKb: string;
  readonly generatedAtIso: string;
}

export interface InstallIsrData {
  readonly defaultHostUrl: string;
  readonly defaultSiteKey: string;
  readonly supportedFrameworksCount: number;
}

export interface WorkspaceOverviewServerData {
  readonly workspaceSlug: string;
  readonly defaultSiteId: string;
  readonly user: ServerUserProfile;
  readonly openConversationsCount: number;
  readonly avgFirstResponseSeconds: number;
  readonly csatPercent: number;
  readonly activeDepartmentsCount: number;
  readonly activeConversationsCount: number;
  readonly widgetVersion: number;
}

export interface WorkspaceSiteItem {
  readonly id: string;
  readonly nameFa: string;
  readonly nameEn: string;
  readonly domain: string;
  readonly key: string;
  readonly active: boolean;
}

export interface WorkspaceListItem {
  readonly id: string;
  readonly nameFa: string;
  readonly nameEn: string;
  readonly slug: string;
  readonly role: string;
  readonly sitesCount: number;
}

export interface NotificationServerItem {
  readonly id: string;
  readonly titleFa: string;
  readonly titleEn: string;
  readonly bodyFa: string;
  readonly bodyEn: string;
  readonly timeFa: string;
  readonly timeEn: string;
  readonly read: boolean;
  readonly type: "sla" | "system";
}

export interface BillingServerData {
  readonly planCode: string;
  readonly sitesUsed: number;
  readonly sitesLimit: number;
  readonly agentsUsed: number;
  readonly agentsLimit: number;
  readonly monthlyChatsUsed: number;
  readonly monthlyChatsLimit: number;
}

export interface AnalyticsServerData {
  readonly totalWeeklyChats: number;
  readonly weeklyDeltaPct: number;
  readonly avgFirstResponseSeconds: number;
  readonly slaCompliancePct: number;
  readonly csatScore: number;
  readonly csatVotes: number;
  readonly dailyCounts: readonly number[];
  readonly departmentSla: readonly {
    readonly emoji: string;
    readonly nameFa: string;
    readonly nameEn: string;
    readonly chats: number;
    readonly slaPct: number;
    readonly tone: "success" | "primary" | "warning";
  }[];
}

export interface DiagnosticsServerData {
  readonly siteKey: string;
  readonly hostUrl: string;
  readonly allowedDomains: readonly string[];
}

export interface PublicWidgetDepartment {
  readonly id: string;
  readonly slug: string;
  readonly nameFa: string;
  readonly nameEn: string;
  readonly descFa: string;
  readonly descEn: string;
  readonly emoji: string;
  readonly color: string;
}

export interface WidgetServerData {
  readonly config: WidgetConfigDto | null;
  readonly departments: readonly PublicWidgetDepartment[];
}

const DEFAULT_HOST =
  (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/+$/, "") || "https://your-pingdesk-domain.com";

const FALLBACK_USER: ServerUserProfile = {
  fullName: "Ali Fotoohi",
  email: "admin@pingdesk.app",
  authenticated: false,
};

/**
 * Pure cacheable ISR data for `/` (never touches cookies or headers).
 */
export async function getLandingIsrData(): Promise<LandingIsrData> {
  return {
    supportedFrameworksCount: 8,
    widgetBundleKb: "< 3KB",
    generatedAtIso: new Date().toISOString(),
  };
}

/**
 * Pure cacheable ISR data for `/install` (never touches cookies or headers).
 */
export async function getInstallIsrData(): Promise<InstallIsrData> {
  return {
    defaultHostUrl: DEFAULT_HOST,
    defaultSiteKey: "pk_live_demo_site_01",
    supportedFrameworksCount: 8,
  };
}

/**
 * Reads user locale cookie on dynamic SSR routes ONLY.
 */
export async function getRequestLocale(): Promise<Locale> {
  try {
    const cookieStore = await cookies();
    return cookieStore.get("pd_locale")?.value === "en" ? "en" : "fa";
  } catch {
    return "fa";
  }
}

/**
 * Loads authenticated Supabase user profile on SSR routes with graceful fallback.
 */
export async function getServerUserProfile(): Promise<ServerUserProfile> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return FALLBACK_USER;
  }
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return FALLBACK_USER;

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle();

    return {
      fullName:
        (typeof profile?.full_name === "string" && profile.full_name.trim()) ||
        (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
        user.email?.split("@")[0] ||
        FALLBACK_USER.fullName,
      email: user.email ?? FALLBACK_USER.email,
      authenticated: true,
    };
  } catch {
    return FALLBACK_USER;
  }
}

export async function getWorkspaceOverviewData(
  workspaceSlug: string,
): Promise<WorkspaceOverviewServerData> {
  const user = await getServerUserProfile();
  let defaultSiteId = "default-site";
  let openConversationsCount = 12;
  let activeDepartmentsCount = 4;

  if (user.authenticated) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data: ws } = await supabase
        .from("workspaces")
        .select("id")
        .eq("slug", workspaceSlug)
        .maybeSingle();

      if (ws?.id) {
        const { data: firstSite } = await supabase
          .from("sites")
          .select("id")
          .eq("workspace_id", ws.id)
          .limit(1)
          .maybeSingle();

        if (firstSite?.id) {
          defaultSiteId = String(firstSite.id);
          const [{ count: openCount }, { count: deptCount }] = await Promise.all([
            supabase
              .from("conversations")
              .select("id", { count: "exact", head: true })
              .eq("site_id", firstSite.id)
              .eq("status", "OPEN"),
            supabase
              .from("departments")
              .select("id", { count: "exact", head: true })
              .eq("site_id", firstSite.id)
              .eq("is_enabled", true),
          ]);
          if (typeof openCount === "number") openConversationsCount = openCount;
          if (typeof deptCount === "number") activeDepartmentsCount = deptCount;
        }
      }
    } catch {
      // Retain clean fallback metrics
    }
  }

  return {
    workspaceSlug,
    defaultSiteId,
    user,
    openConversationsCount,
    avgFirstResponseSeconds: 38,
    csatPercent: 96,
    activeDepartmentsCount,
    activeConversationsCount: Math.min(openConversationsCount, 3),
    widgetVersion: 1,
  };
}

export async function getWorkspaceSitesData(
  workspaceSlug: string,
): Promise<{ readonly user: ServerUserProfile; readonly sites: readonly WorkspaceSiteItem[] }> {
  const user = await getServerUserProfile();
  const fallback: readonly WorkspaceSiteItem[] = [
    {
      id: "default-site",
      nameFa: "وب‌سایت اصلی فروشگاه",
      nameEn: "Main Storefront Website",
      domain: "shopdemo.ir",
      key: "pk_live_demo_site_01",
      active: true,
    },
    {
      id: "docs-site",
      nameFa: "پرتال مستندات فنی",
      nameEn: "Developer Docs Portal",
      domain: "docs.shopdemo.ir",
      key: "pk_live_docs_site_02",
      active: true,
    },
  ];

  if (user.authenticated) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data: ws } = await supabase
        .from("workspaces")
        .select("id")
        .eq("slug", workspaceSlug)
        .maybeSingle();
      if (ws?.id) {
        const { data: rows } = await supabase
          .from("sites")
          .select("id, name, site_key, is_active")
          .eq("workspace_id", ws.id)
          .order("created_at", { ascending: true });
        if (rows && rows.length > 0) {
          return {
            user,
            sites: rows.map((r) => ({
              id: String(r.id),
              nameFa: String(r.name),
              nameEn: String(r.name),
              domain: "configured-domain",
              key: String(r.site_key),
              active: Boolean(r.is_active),
            })),
          };
        }
      }
    } catch {
      // Fallback
    }
  }

  return { user, sites: fallback };
}

export async function getWorkspacesListData(workspaceSlug: string): Promise<{
  readonly user: ServerUserProfile;
  readonly workspaces: readonly WorkspaceListItem[];
}> {
  const user = await getServerUserProfile();
  const fallback: readonly WorkspaceListItem[] = [
    {
      id: "ws-1",
      nameFa: "فضای کاری اصلی",
      nameEn: "Primary Workspace",
      slug: workspaceSlug,
      role: "OWNER",
      sitesCount: 2,
    },
  ];

  if (user.authenticated) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data: rows } = await supabase
        .from("workspaces")
        .select("id, name, slug")
        .order("created_at", { ascending: true });
      if (rows && rows.length > 0) {
        return {
          user,
          workspaces: rows.map((r) => ({
            id: String(r.id),
            nameFa: String(r.name),
            nameEn: String(r.name),
            slug: String(r.slug),
            role: "OWNER",
            sitesCount: 1,
          })),
        };
      }
    } catch {
      // Fallback
    }
  }

  return { user, workspaces: fallback };
}

export async function getWorkspaceNotificationsData(): Promise<{
  readonly user: ServerUserProfile;
  readonly items: readonly NotificationServerItem[];
}> {
  const user = await getServerUserProfile();
  return {
    user,
    items: [
      {
        id: "n1",
        titleFa: "گفتگوی فوری تخصیص‌نیافته",
        titleEn: "Urgent unassigned conversation",
        bodyFa: "مهدی کریمی در دپارتمان آموزش پیامی ارسال کرد (۴ دقیقه تا SLA).",
        bodyEn: "Mahdi Karimi sent a message in Courses & Training (4 min to SLA breach).",
        timeFa: "۵ دقیقه پیش",
        timeEn: "5m ago",
        read: false,
        type: "sla",
      },
      {
        id: "n2",
        titleFa: "نسخه جدید ویجت منتشر شد",
        titleEn: "New widget version published",
        bodyFa: "تنظیمات رنگ و ماژول‌های سایت اصلی به نسخه v2 ارتقا یافت.",
        bodyEn: "Brand colors and modular settings for the main site were published as v2.",
        timeFa: "۲ ساعت پیش",
        timeEn: "2h ago",
        read: true,
        type: "system",
      },
    ],
  };
}

export async function getWorkspaceBillingData(): Promise<{
  readonly user: ServerUserProfile;
  readonly billing: BillingServerData;
}> {
  const user = await getServerUserProfile();
  return {
    user,
    billing: {
      planCode: "FREE",
      sitesUsed: 2,
      sitesLimit: 2,
      agentsUsed: 3,
      agentsLimit: 3,
      monthlyChatsUsed: 148,
      monthlyChatsLimit: 500,
    },
  };
}

export async function getSiteAnalyticsData(): Promise<{
  readonly user: ServerUserProfile;
  readonly analytics: AnalyticsServerData;
}> {
  const user = await getServerUserProfile();
  return {
    user,
    analytics: {
      totalWeeklyChats: 427,
      weeklyDeltaPct: 18,
      avgFirstResponseSeconds: 38,
      slaCompliancePct: 96.4,
      csatScore: 4.8,
      csatVotes: 112,
      dailyCounts: [42, 58, 51, 74, 69, 85, 48],
      departmentSla: [
        {
          emoji: "💼",
          nameFa: "فروش و مشاوره خرید",
          nameEn: "Sales & Pre-Purchase",
          chats: 162,
          slaPct: 98,
          tone: "success",
        },
        {
          emoji: "🛠️",
          nameFa: "پشتیبانی فنی و باگ",
          nameEn: "Technical Support & Bugs",
          chats: 134,
          slaPct: 93,
          tone: "primary",
        },
        {
          emoji: "💳",
          nameFa: "امور مالی و فاکتور",
          nameEn: "Billing & Invoices",
          chats: 89,
          slaPct: 96,
          tone: "success",
        },
        {
          emoji: "🎓",
          nameFa: "مشاوره دوره‌ها و آموزش",
          nameEn: "Courses & Training",
          chats: 42,
          slaPct: 88,
          tone: "warning",
        },
      ],
    },
  };
}

export async function getSiteDiagnosticsData(siteId: string): Promise<{
  readonly user: ServerUserProfile;
  readonly diagnostics: DiagnosticsServerData;
}> {
  const user = await getServerUserProfile();
  let siteKey = "pk_live_demo_site_01";
  let allowedDomains: readonly string[] = ["shopdemo.ir", "app.shopdemo.ir"];

  if (user.authenticated) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data: site } = await supabase
        .from("sites")
        .select("site_key")
        .eq("id", siteId)
        .maybeSingle();
      if (site?.site_key) {
        siteKey = String(site.site_key);
      }
      const { data: doms } = await supabase
        .from("site_domains")
        .select("domain")
        .eq("site_id", siteId);
      if (doms && doms.length > 0) {
        allowedDomains = doms.map((d) => String(d.domain));
      }
    } catch {
      // Fallback
    }
  }

  return {
    user,
    diagnostics: {
      siteKey,
      hostUrl: DEFAULT_HOST,
      allowedDomains,
    },
  };
}

export async function getWidgetSsrData(siteKey: string): Promise<WidgetServerData> {
  const fallbackDepartments: readonly PublicWidgetDepartment[] = [
    {
      id: "00000000-0000-4000-8000-000000000001",
      slug: "sales",
      nameFa: "فروش و مشاوره خرید",
      nameEn: "Sales & Pre-Purchase",
      descFa: "راهنمایی برای انتخاب پلن، تخفیف‌ها و ثبت سفارش",
      descEn: "Help with plans, pricing inquiries, and orders",
      emoji: "💼",
      color: "#6366F1",
    },
    {
      id: "00000000-0000-4000-8000-000000000002",
      slug: "technical",
      nameFa: "پشتیبانی فنی و باگ",
      nameEn: "Technical Support & Bugs",
      descFa: "رفع خطاهای سایت، نصب اسکریپت و مشکلات فنی",
      descEn: "Site troubleshooting, script installation, and bug fixes",
      emoji: "🛠️",
      color: "#22D3EE",
    },
    {
      id: "00000000-0000-4000-8000-000000000003",
      slug: "billing",
      nameFa: "امور مالی و فاکتور",
      nameEn: "Billing & Invoices",
      descFa: "پیگیری پرداخت‌ها، استرداد وجه و صدور فاکتور",
      descEn: "Payments, refunds, and invoice requests",
      emoji: "💳",
      color: "#10B981",
    },
  ];

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return { config: null, departments: fallbackDepartments };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: site } = await supabase
      .from("sites")
      .select("id")
      .eq("site_key", siteKey)
      .eq("is_active", true)
      .maybeSingle();

    if (!site?.id) {
      return { config: null, departments: fallbackDepartments };
    }

    const [{ data: cfg }, { data: depts }] = await Promise.all([
      supabase
        .from("widget_configs")
        .select("published_config")
        .eq("site_id", site.id)
        .maybeSingle(),
      supabase
        .from("departments")
        .select("id, slug, name, description, emoji, color")
        .eq("site_id", site.id)
        .eq("is_enabled", true)
        .order("sort_order", { ascending: true }),
    ]);

    return {
      config: (cfg?.published_config as WidgetConfigDto | null) ?? null,
      departments:
        depts && depts.length > 0
          ? depts.map((d) => ({
              id: String(d.id),
              slug: String(d.slug),
              nameFa: String(d.name),
              nameEn: String(d.name),
              descFa: String(d.description ?? ""),
              descEn: String(d.description ?? ""),
              emoji: String(d.emoji ?? "💬"),
              color: String(d.color ?? "#6366F1"),
            }))
          : fallbackDepartments,
    };
  } catch {
    return { config: null, departments: fallbackDepartments };
  }
}
