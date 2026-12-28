import "server-only";
import { cookies } from "next/headers";
import type { TenantRole } from "@/config/permissions";
import { logEvent } from "@/lib/logging/logger";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Locale } from "@/types/domain";
import type { WidgetConfigDto } from "@/lib/validation/schemas";

export interface ServerUserProfile {
  readonly userId: string | null;
  readonly fullName: string;
  readonly email: string;
  readonly avatarUrl?: string | null;
  readonly jobTitle?: string;
  readonly bio?: string;
  readonly phoneExt?: string;
  readonly chatSignature?: string;
  readonly timezone?: string;
  readonly shiftStart?: string;
  readonly shiftEnd?: string;
  readonly workdays?: readonly string[];
  readonly maxConcurrentChats?: number;
  readonly authenticated: boolean;
}

export interface WorkspaceSiteContext {
  readonly user: ServerUserProfile;
  readonly workspaceId: string | null;
  readonly workspaceRole: TenantRole | null;
  readonly siteRole: TenantRole | null;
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
  readonly workspaceId: string | null;
  readonly workspaceSlug: string;
  readonly defaultSiteId: string | null;
  readonly user: ServerUserProfile;
  readonly userRole?: TenantRole | null;
  readonly openConversationsCount: number;
  readonly avgFirstResponseSeconds: number | null;
  readonly csatPercent: number | null;
  readonly activeDepartmentsCount: number;
  readonly activeConversationsCount: number;
  readonly widgetVersion: number;
  readonly hasRealData: boolean;
}

export interface WorkspaceSiteItem {
  readonly id: string;
  readonly name: string;
  readonly domains: readonly { readonly hostname: string; readonly allowSubdomains: boolean }[];
  readonly key: string;
  readonly status: "ACTIVE" | "PAUSED" | "ARCHIVED";
}

export interface WorkspaceListItem {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly role: string;
  readonly sitesCount: number;
}

export interface NotificationServerItem {
  readonly id: string;
  readonly eventType: string;
  readonly title: string;
  readonly body: string;
  readonly linkPath: string | null;
  readonly createdAt: string;
  readonly readAt: string | null;
}

export interface BillingServerData {
  readonly available: boolean;
  readonly planCode: string | null;
  readonly status: string | null;
  readonly sitesUsed: number;
  readonly sitesLimit: number | null;
  readonly agentsUsed: number;
  readonly agentsLimit: number | null;
  readonly monthlyChatsUsed: number;
  readonly monthlyChatsLimit: number | null;
}

export interface AnalyticsServerData {
  readonly available: boolean;
  readonly scope: "SITE" | "SELF" | null;
  readonly totalConversations: number;
  readonly openConversations: number;
  readonly pendingConversations: number;
  readonly resolvedConversations: number;
  readonly avgFirstResponseSeconds: number;
  readonly avgCsat: number | null;
  readonly csatCount: number;
}

export interface DiagnosticsServerData {
  readonly workspaceId: string | null;
  readonly siteId: string;
  readonly siteKey: string | null;
  readonly siteStatus: string | null;
  readonly hostUrl: string;
  readonly allowedDomains: readonly {
    readonly hostname: string;
    readonly allowSubdomains: boolean;
  }[];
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

const UNAUTHENTICATED_USER: ServerUserProfile = {
  userId: null,
  fullName: "",
  email: "",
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
 * Loads authenticated Supabase user profile on SSR routes.
 * Never returns fabricated demo user identities.
 */
export async function getServerUserProfile(): Promise<ServerUserProfile> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return UNAUTHENTICATED_USER;
  }
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return UNAUTHENTICATED_USER;

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, avatar_path")
      .eq("id", user.id)
      .maybeSingle();

    let avatarUrl: string | null = null;
    const rawAvatarPath =
      typeof profile?.avatar_path === "string" ? profile.avatar_path.trim() : "";
    if (rawAvatarPath.startsWith("https://")) {
      avatarUrl = rawAvatarPath;
    } else if (rawAvatarPath.length > 0) {
      const signed = await supabase.storage
        .from("attachments")
        .createSignedUrl(rawAvatarPath, 3600);
      if (!signed.error && signed.data?.signedUrl) {
        avatarUrl = signed.data.signedUrl;
      }
    }

    const meta = user.user_metadata ?? {};
    const rawWorkdays = Array.isArray(meta.workdays)
      ? meta.workdays.filter((d): d is string => typeof d === "string").slice(0, 7)
      : ["sat", "sun", "mon", "tue", "wed"];

    return {
      userId: user.id,
      fullName:
        (typeof profile?.full_name === "string" && profile.full_name.trim()) ||
        (typeof meta.full_name === "string" && meta.full_name) ||
        user.email?.split("@")[0] ||
        "",
      email: user.email ?? "",
      avatarUrl,
      jobTitle: typeof meta.job_title === "string" ? meta.job_title : "",
      bio: typeof meta.bio === "string" ? meta.bio : "",
      phoneExt: typeof meta.phone_ext === "string" ? meta.phone_ext : "",
      chatSignature: typeof meta.chat_signature === "string" ? meta.chat_signature : "",
      timezone: typeof meta.timezone === "string" ? meta.timezone : "Asia/Tehran",
      shiftStart: typeof meta.shift_start === "string" ? meta.shift_start : "09:00",
      shiftEnd: typeof meta.shift_end === "string" ? meta.shift_end : "18:00",
      workdays: rawWorkdays,
      maxConcurrentChats:
        typeof meta.max_concurrent_chats === "number" ? meta.max_concurrent_chats : 6,
      authenticated: true,
    };
  } catch (err) {
    logEvent("warn", "loader.user_profile_failed", { err });
    return UNAUTHENTICATED_USER;
  }
}

/**
 * Resolves authenticated user's workspaceId, workspaceRole, and optional siteRole under RLS.
 */
export async function resolveWorkspaceSiteContext(
  workspaceSlug: string,
  siteId?: string,
): Promise<WorkspaceSiteContext> {
  const user = await getServerUserProfile();
  if (!user.authenticated || !user.userId) {
    return { user, workspaceId: null, workspaceRole: null, siteRole: null };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: ws } = await supabase
      .from("workspaces")
      .select("id")
      .eq("slug", workspaceSlug)
      .maybeSingle();

    if (!ws?.id) {
      return { user, workspaceId: null, workspaceRole: null, siteRole: null };
    }

    const workspaceId = String(ws.id);
    const { data: wsMember } = await supabase
      .from("workspace_members")
      .select("role")
      .eq("workspace_id", workspaceId)
      .eq("user_id", user.userId)
      .eq("status", "ACTIVE")
      .maybeSingle();

    let siteRole: TenantRole | null = null;
    if (siteId) {
      const { data: sm } = await supabase
        .from("site_members")
        .select("role")
        .eq("workspace_id", workspaceId)
        .eq("site_id", siteId)
        .eq("user_id", user.userId)
        .eq("status", "ACTIVE")
        .maybeSingle();
      siteRole = (sm?.role as TenantRole | undefined) ?? null;
    }

    return {
      user,
      workspaceId,
      workspaceRole: (wsMember?.role as TenantRole | undefined) ?? null,
      siteRole,
    };
  } catch (err) {
    logEvent("warn", "loader.workspace_context_failed", { workspaceSlug, err });
    return { user, workspaceId: null, workspaceRole: null, siteRole: null };
  }
}

export async function getWorkspaceOverviewData(
  workspaceSlug: string,
): Promise<WorkspaceOverviewServerData> {
  const ctx = await resolveWorkspaceSiteContext(workspaceSlug);
  const empty: WorkspaceOverviewServerData = {
    workspaceId: ctx.workspaceId,
    workspaceSlug,
    defaultSiteId: null,
    user: ctx.user,
    openConversationsCount: 0,
    avgFirstResponseSeconds: null,
    csatPercent: null,
    activeDepartmentsCount: 0,
    activeConversationsCount: 0,
    widgetVersion: 0,
    hasRealData: false,
  };

  if (!ctx.user.authenticated || !ctx.workspaceId) {
    return empty;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: firstSite } = await supabase
      .from("sites")
      .select("id")
      .eq("workspace_id", ctx.workspaceId)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!firstSite?.id) {
      return { ...empty, hasRealData: true };
    }

    const defaultSiteId = String(firstSite.id);
    const [analyticsRes, deptRes, cfgRes, siteMemberRes] = await Promise.all([
      supabase.rpc("get_site_analytics_summary", {
        p_workspace_id: ctx.workspaceId,
        p_site_id: defaultSiteId,
      }),
      supabase
        .from("departments")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", ctx.workspaceId)
        .eq("site_id", defaultSiteId)
        .eq("is_enabled", true),
      supabase
        .from("widget_configs")
        .select("published_version")
        .eq("workspace_id", ctx.workspaceId)
        .eq("site_id", defaultSiteId)
        .maybeSingle(),
      ctx.user.userId
        ? supabase
            .from("site_members")
            .select("role")
            .eq("workspace_id", ctx.workspaceId)
            .eq("site_id", defaultSiteId)
            .eq("user_id", ctx.user.userId)
            .eq("status", "ACTIVE")
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const resolvedRole =
      (siteMemberRes.data?.role as TenantRole | undefined) ?? ctx.workspaceRole ?? null;

    const agg = (Array.isArray(analyticsRes.data) ? analyticsRes.data[0] : null) as {
      open_conversations?: number | string;
      pending_conversations?: number | string;
      avg_first_response_seconds?: number | string;
      avg_csat?: number | string | null;
    } | null;

    const openCount = Number(agg?.open_conversations ?? 0);
    const pendingCount = Number(agg?.pending_conversations ?? 0);
    const avgCsatRaw =
      agg?.avg_csat !== null && agg?.avg_csat !== undefined ? Number(agg.avg_csat) : null;

    return {
      workspaceId: ctx.workspaceId,
      workspaceSlug,
      defaultSiteId,
      user: ctx.user,
      userRole: resolvedRole,
      openConversationsCount: openCount,
      avgFirstResponseSeconds: agg ? Number(agg.avg_first_response_seconds ?? 0) : null,
      csatPercent: avgCsatRaw !== null ? Math.round((avgCsatRaw / 5) * 100) : null,
      activeDepartmentsCount: typeof deptRes.count === "number" ? deptRes.count : 0,
      activeConversationsCount: openCount + pendingCount,
      widgetVersion: Number(cfgRes.data?.published_version ?? 0),
      hasRealData: true,
    };
  } catch (err) {
    logEvent("warn", "loader.workspace_overview_failed", { workspaceSlug, err });
    return empty;
  }
}

export async function getWorkspaceSitesData(workspaceSlug: string): Promise<{
  readonly user: ServerUserProfile;
  readonly workspaceId: string | null;
  readonly workspaceRole: TenantRole | null;
  readonly sites: readonly WorkspaceSiteItem[];
}> {
  const ctx = await resolveWorkspaceSiteContext(workspaceSlug);
  if (!ctx.user.authenticated || !ctx.workspaceId) {
    return {
      user: ctx.user,
      workspaceId: ctx.workspaceId,
      workspaceRole: ctx.workspaceRole,
      sites: [],
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: rows } = await supabase
      .from("sites")
      .select("id, name, site_key, status, site_domains ( hostname, allow_subdomains )")
      .eq("workspace_id", ctx.workspaceId)
      .order("created_at", { ascending: true });

    const sites: WorkspaceSiteItem[] = (rows ?? []).map((r) => {
      const domains = Array.isArray(r.site_domains)
        ? (r.site_domains as Array<{ hostname?: string; allow_subdomains?: boolean }>)
            .filter((d) => typeof d.hostname === "string")
            .map((d) => ({
              hostname: String(d.hostname),
              allowSubdomains: Boolean(d.allow_subdomains),
            }))
        : [];
      return {
        id: String(r.id),
        name: String(r.name),
        domains,
        key: String(r.site_key),
        status: (r.status as "ACTIVE" | "PAUSED" | "ARCHIVED") ?? "ACTIVE",
      };
    });

    return {
      user: ctx.user,
      workspaceId: ctx.workspaceId,
      workspaceRole: ctx.workspaceRole,
      sites,
    };
  } catch (err) {
    logEvent("warn", "loader.workspace_sites_failed", { workspaceSlug, err });
    return {
      user: ctx.user,
      workspaceId: ctx.workspaceId,
      workspaceRole: ctx.workspaceRole,
      sites: [],
    };
  }
}

export async function getWorkspacesListData(): Promise<{
  readonly user: ServerUserProfile;
  readonly workspaces: readonly WorkspaceListItem[];
}> {
  const user = await getServerUserProfile();
  if (!user.authenticated || !user.userId) {
    return { user, workspaces: [] };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: rows } = await supabase
      .from("workspace_members")
      .select("role, workspaces ( id, name, slug, sites ( id ) )")
      .eq("user_id", user.userId)
      .eq("status", "ACTIVE");

    const workspaces: WorkspaceListItem[] = [];
    for (const r of rows ?? []) {
      const ws = r.workspaces as {
        id?: string;
        name?: string;
        slug?: string;
        sites?: Array<{ id: string }>;
      } | null;
      if (!ws?.id || !ws.slug) continue;
      workspaces.push({
        id: String(ws.id),
        name: String(ws.name ?? ws.slug),
        slug: String(ws.slug),
        role: String(r.role),
        sitesCount: Array.isArray(ws.sites) ? ws.sites.length : 0,
      });
    }

    return { user, workspaces };
  } catch (err) {
    logEvent("warn", "loader.workspaces_list_failed", { err });
    return { user, workspaces: [] };
  }
}

export async function getWorkspaceNotificationsData(): Promise<{
  readonly user: ServerUserProfile;
  readonly items: readonly NotificationServerItem[];
}> {
  const user = await getServerUserProfile();
  if (!user.authenticated || !user.userId) {
    return { user, items: [] };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("notifications")
      .select("id, event_type, title, body, link_path, read_at, created_at")
      .eq("user_id", user.userId)
      .order("created_at", { ascending: false })
      .limit(50);

    const items: NotificationServerItem[] = (data ?? []).map((n) => ({
      id: String(n.id),
      eventType: String(n.event_type),
      title: String(n.title),
      body: String(n.body),
      linkPath: (n.link_path as string | null) ?? null,
      createdAt: String(n.created_at),
      readAt: (n.read_at as string | null) ?? null,
    }));

    return { user, items };
  } catch (err) {
    logEvent("warn", "loader.notifications_failed", { err });
    return { user, items: [] };
  }
}

export async function getWorkspaceBillingData(workspaceSlug: string): Promise<{
  readonly user: ServerUserProfile;
  readonly billing: BillingServerData;
}> {
  const ctx = await resolveWorkspaceSiteContext(workspaceSlug);
  const unavailable: BillingServerData = {
    available: false,
    planCode: null,
    status: null,
    sitesUsed: 0,
    sitesLimit: null,
    agentsUsed: 0,
    agentsLimit: null,
    monthlyChatsUsed: 0,
    monthlyChatsLimit: null,
  };

  if (!ctx.user.authenticated || !ctx.workspaceId) {
    return { user: ctx.user, billing: unavailable };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const [subRes, sitesRes, membersRes, convsRes] = await Promise.all([
      supabase
        .from("workspace_subscriptions")
        .select(
          "plan_id, status, subscription_plans ( max_sites, max_agents, max_monthly_conversations )",
        )
        .eq("workspace_id", ctx.workspaceId)
        .maybeSingle(),
      supabase
        .from("sites")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", ctx.workspaceId),
      supabase
        .from("workspace_members")
        .select("user_id", { count: "exact", head: true })
        .eq("workspace_id", ctx.workspaceId)
        .eq("status", "ACTIVE"),
      supabase
        .from("conversations")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", ctx.workspaceId),
    ]);

    if (!subRes.data) {
      return { user: ctx.user, billing: unavailable };
    }

    const plan = subRes.data.subscription_plans as {
      max_sites?: number;
      max_agents?: number;
      max_monthly_conversations?: number;
    } | null;

    return {
      user: ctx.user,
      billing: {
        available: true,
        planCode: String(subRes.data.plan_id),
        status: String(subRes.data.status),
        sitesUsed: typeof sitesRes.count === "number" ? sitesRes.count : 0,
        sitesLimit: typeof plan?.max_sites === "number" ? plan.max_sites : null,
        agentsUsed: typeof membersRes.count === "number" ? membersRes.count : 0,
        agentsLimit: typeof plan?.max_agents === "number" ? plan.max_agents : null,
        monthlyChatsUsed: typeof convsRes.count === "number" ? convsRes.count : 0,
        monthlyChatsLimit:
          typeof plan?.max_monthly_conversations === "number"
            ? plan.max_monthly_conversations
            : null,
      },
    };
  } catch (err) {
    logEvent("warn", "loader.billing_failed", { workspaceSlug, err });
    return { user: ctx.user, billing: unavailable };
  }
}

export async function getSiteAnalyticsData(
  workspaceSlug: string,
  siteId: string,
): Promise<{
  readonly user: ServerUserProfile;
  readonly analytics: AnalyticsServerData;
}> {
  const ctx = await resolveWorkspaceSiteContext(workspaceSlug, siteId);
  const empty: AnalyticsServerData = {
    available: false,
    scope: null,
    totalConversations: 0,
    openConversations: 0,
    pendingConversations: 0,
    resolvedConversations: 0,
    avgFirstResponseSeconds: 0,
    avgCsat: null,
    csatCount: 0,
  };

  if (!ctx.user.authenticated || !ctx.workspaceId) {
    return { user: ctx.user, analytics: empty };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: rows, error } = await supabase.rpc("get_site_analytics_summary", {
      p_workspace_id: ctx.workspaceId,
      p_site_id: siteId,
    });

    if (error || !Array.isArray(rows) || rows.length === 0) {
      return { user: ctx.user, analytics: empty };
    }

    const row = rows[0] as {
      total_conversations?: number | string;
      open_conversations?: number | string;
      pending_conversations?: number | string;
      resolved_conversations?: number | string;
      avg_first_response_seconds?: number | string;
      avg_csat?: number | string | null;
      csat_count?: number | string;
      scope?: "SITE" | "SELF";
    };

    return {
      user: ctx.user,
      analytics: {
        available: true,
        scope: row.scope ?? null,
        totalConversations: Number(row.total_conversations ?? 0),
        openConversations: Number(row.open_conversations ?? 0),
        pendingConversations: Number(row.pending_conversations ?? 0),
        resolvedConversations: Number(row.resolved_conversations ?? 0),
        avgFirstResponseSeconds: Number(row.avg_first_response_seconds ?? 0),
        avgCsat: row.avg_csat !== null && row.avg_csat !== undefined ? Number(row.avg_csat) : null,
        csatCount: Number(row.csat_count ?? 0),
      },
    };
  } catch (err) {
    logEvent("warn", "loader.site_analytics_failed", { workspaceSlug, siteId, err });
    return { user: ctx.user, analytics: empty };
  }
}

export async function getSiteDiagnosticsData(
  workspaceSlug: string,
  siteId: string,
): Promise<{
  readonly user: ServerUserProfile;
  readonly diagnostics: DiagnosticsServerData;
}> {
  const ctx = await resolveWorkspaceSiteContext(workspaceSlug, siteId);
  let siteKey: string | null = null;
  let siteStatus: string | null = null;
  let allowedDomains: { hostname: string; allowSubdomains: boolean }[] = [];

  if (ctx.user.authenticated && ctx.workspaceId) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data: site } = await supabase
        .from("sites")
        .select("site_key, status")
        .eq("id", siteId)
        .eq("workspace_id", ctx.workspaceId)
        .maybeSingle();

      if (site) {
        siteKey = String(site.site_key);
        siteStatus = String(site.status);
      }

      const { data: doms } = await supabase
        .from("site_domains")
        .select("hostname, allow_subdomains")
        .eq("workspace_id", ctx.workspaceId)
        .eq("site_id", siteId)
        .order("hostname", { ascending: true });

      if (doms) {
        allowedDomains = doms.map((d) => ({
          hostname: String(d.hostname),
          allowSubdomains: Boolean(d.allow_subdomains),
        }));
      }
    } catch (err) {
      logEvent("warn", "loader.site_diagnostics_failed", { workspaceSlug, siteId, err });
    }
  }

  return {
    user: ctx.user,
    diagnostics: {
      workspaceId: ctx.workspaceId,
      siteId,
      siteKey,
      siteStatus,
      hostUrl: DEFAULT_HOST,
      allowedDomains,
    },
  };
}

/**
 * Loads public published widget config & active departments via anon-safe RPC
 * `get_public_widget_bootstrap` (no site_domains exposed, no fake fallback departments).
 */
export async function getWidgetSsrData(siteKey: string): Promise<WidgetServerData> {
  if (
    siteKey === "pk_live_demo_site_01" ||
    siteKey === "pk_live_your_site_key" ||
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return { config: null, departments: [] };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: rpcRows, error } = await supabase.rpc("get_public_widget_bootstrap", {
      p_site_key: siteKey,
    });

    if (error) {
      logEvent("warn", "widget.ssr_bootstrap_failed", {
        siteKeyPrefix: siteKey.slice(0, 12),
        errorCode: error.code ?? "UNKNOWN",
      });
      return { config: null, departments: [] };
    }

    const row = (Array.isArray(rpcRows) ? rpcRows[0] : null) as {
      published_config?: WidgetConfigDto | null;
      departments?: Array<{
        id: string;
        name: string;
        description?: string;
        emoji?: string;
        color?: string;
      }>;
    } | null;

    if (!row) {
      return { config: null, departments: [] };
    }

    const depts = Array.isArray(row.departments) ? row.departments : [];
    return {
      config: row.published_config ?? null,
      departments: depts.map((d) => ({
        id: String(d.id),
        slug: String(d.id),
        nameFa: String(d.name),
        nameEn: String(d.name),
        descFa: String(d.description ?? ""),
        descEn: String(d.description ?? ""),
        emoji: String(d.emoji ?? "💬"),
        color: String(d.color ?? "#6366F1"),
      })),
    };
  } catch (err) {
    logEvent("warn", "widget.ssr_bootstrap_exception", {
      siteKeyPrefix: siteKey.slice(0, 12),
      err,
    });
    return { config: null, departments: [] };
  }
}
