import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { hasWorkspacePermission } from "@/config/permissions";
import { AppError, createSuccessResponse, toSafeApiError } from "@/lib/errors/app-error";
import { logEvent } from "@/lib/logging/logger";
import { requireTenantPermission } from "@/lib/security/server-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    const siteId = req.nextUrl.searchParams.get("siteId");
    if (!workspaceId || !siteId) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        message: "workspaceId and siteId are required.",
        statusCode: 400,
      });
    }

    const ctx = await requireTenantPermission({
      workspaceId,
      siteId,
      permission: "conversation:read_assigned",
    });

    const resolvedSiteId = ctx.siteId ?? siteId;
    const supabase = await createSupabaseServerClient();
    const admin = createSupabaseAdminClient();

    // Active site members (profiles RLS is self-only and site_members references workspace_members,
    // not profiles directly, so PostgREST cannot embed profiles on site_members — fetch profiles in
    // a second scoped admin query strictly after requireTenantPermission).
    const { data: membersData, error: membersErr } = await admin
      .from("site_members")
      .select("user_id, role, availability_status, status")
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", resolvedSiteId)
      .eq("status", "ACTIVE");

    if (membersErr) {
      logEvent("error", "team.members_load_failed", {
        requestId,
        workspaceId: ctx.workspaceId,
        siteId: resolvedSiteId,
        pgCode: membersErr.code ?? null,
      });
      throw new AppError({
        code: "INTERNAL_ERROR",
        message: "Failed to load site members.",
        statusCode: 500,
      });
    }

    const userIds = Array.from(new Set((membersData ?? []).map((m) => String(m.user_id))));
    const profileMap = new Map<string, { full_name?: string | null; email?: string | null }>();

    if (userIds.length > 0) {
      const { data: profilesData, error: profilesErr } = await admin
        .from("profiles")
        .select("id, full_name, email")
        .in("id", userIds);

      if (profilesErr) {
        logEvent("error", "team.member_profiles_load_failed", {
          requestId,
          workspaceId: ctx.workspaceId,
          siteId: resolvedSiteId,
          pgCode: profilesErr.code ?? null,
        });
        throw new AppError({
          code: "INTERNAL_ERROR",
          message: "Failed to load member profiles.",
          statusCode: 500,
        });
      }

      for (const profile of profilesData ?? []) {
        profileMap.set(String(profile.id), {
          full_name: typeof profile.full_name === "string" ? profile.full_name : null,
          email: typeof profile.email === "string" ? profile.email : null,
        });
      }
    }

    const { data: macrosData } = await supabase
      .from("macros")
      .select("id, shortcut, title, body, is_shared")
      .eq("workspace_id", ctx.workspaceId)
      .eq("site_id", resolvedSiteId)
      .order("title", { ascending: true });

    let pendingInvitations: Array<{
      id: string;
      email: string;
      role: string;
      expires_at: string;
      created_at: string;
    }> = [];

    const effectiveRole = ctx.siteRole ?? ctx.workspaceRole;
    if (hasWorkspacePermission(effectiveRole, "team:manage")) {
      const { data: invs } = await supabase
        .from("site_invitations")
        .select("id, email, role, expires_at, created_at")
        .eq("workspace_id", ctx.workspaceId)
        .eq("site_id", resolvedSiteId)
        .is("accepted_at", null)
        .is("revoked_at", null)
        .order("created_at", { ascending: false });
      pendingInvitations = (invs ?? []) as typeof pendingInvitations;
    }

    const members = (membersData ?? []).map((m) => {
      const userId = String(m.user_id);
      const prof = profileMap.get(userId) ?? null;
      return {
        id: userId,
        name: (prof?.full_name?.trim() || prof?.email?.split("@")[0] || "Agent").trim(),
        email: prof?.email ?? "",
        role: String(m.role),
        online: m.availability_status === "ONLINE",
      };
    });

    const macros = (macrosData ?? []).map((mac) => ({
      id: String(mac.id),
      shortcut: String(mac.shortcut).replace(/^\//, ""),
      title: String(mac.title),
      body: String(mac.body),
      scope: mac.is_shared ? ("SHARED" as const) : ("PERSONAL" as const),
    }));

    return NextResponse.json(
      createSuccessResponse(
        {
          currentUserId: ctx.userId,
          currentRole: effectiveRole,
          members,
          macros,
          pendingInvitations,
        },
        requestId,
      ),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const safe = toSafeApiError(error, requestId);
    return NextResponse.json(safe.body, { status: safe.statusCode });
  }
}
