import { AppError } from "@/lib/errors/app-error";

export const ROLES = ["OWNER", "ADMIN", "SUPERVISOR", "AGENT", "VIEWER"] as const;
export type TenantRole = (typeof ROLES)[number];

export const ROLE_HIERARCHY: Readonly<Record<TenantRole, number>> = {
  OWNER: 5,
  ADMIN: 4,
  SUPERVISOR: 3,
  AGENT: 2,
  VIEWER: 1,
};

export const WORKSPACE_PERMISSIONS = [
  "workspace:manage",
  "billing:manage",
  "billing:read",
  "site:create",
  "site:archive",
  "security:manage",
  "audit:read",
  "team:manage",
] as const;

export const SITE_PERMISSIONS = [
  "department:manage",
  "studio:publish",
  "conversation:read_all",
  "conversation:read_assigned",
  "conversation:reply",
  "conversation:internal_note",
  "conversation:assign",
  "conversation:transfer_department",
  "conversation:priority",
  "conversation:status",
  "conversation:archive",
  "conversation:bulk",
  "macro:manage_shared",
  "macro:manage_personal",
  "analytics:read",
  "analytics:read_self",
] as const;

export const PERMISSIONS = [...WORKSPACE_PERMISSIONS, ...SITE_PERMISSIONS] as const;

export type WorkspacePermission = (typeof WORKSPACE_PERMISSIONS)[number];
export type SitePermission = (typeof SITE_PERMISSIONS)[number];
export type Permission = (typeof PERMISSIONS)[number];

const WORKSPACE_ROLE_MAP: Readonly<Record<TenantRole, ReadonlySet<WorkspacePermission>>> = {
  OWNER: new Set<WorkspacePermission>(WORKSPACE_PERMISSIONS),
  ADMIN: new Set<WorkspacePermission>([
    "billing:read",
    "site:create",
    "site:archive",
    "security:manage",
    "audit:read",
    "team:manage",
  ]),
  SUPERVISOR: new Set<WorkspacePermission>([]),
  AGENT: new Set<WorkspacePermission>([]),
  VIEWER: new Set<WorkspacePermission>([]),
};

const SITE_ROLE_MAP: Readonly<Record<TenantRole, ReadonlySet<SitePermission>>> = {
  OWNER: new Set<SitePermission>(SITE_PERMISSIONS),
  ADMIN: new Set<SitePermission>(SITE_PERMISSIONS),
  SUPERVISOR: new Set<SitePermission>([
    "conversation:read_all",
    "conversation:read_assigned",
    "conversation:reply",
    "conversation:internal_note",
    "conversation:assign",
    "conversation:transfer_department",
    "conversation:priority",
    "conversation:status",
    "conversation:archive",
    "conversation:bulk",
    "macro:manage_shared",
    "macro:manage_personal",
    "analytics:read",
    "analytics:read_self",
  ]),
  AGENT: new Set<SitePermission>([
    "conversation:read_assigned",
    "conversation:reply",
    "conversation:internal_note",
    "conversation:transfer_department",
    "conversation:status",
    "macro:manage_personal",
    "analytics:read_self",
  ]),
  VIEWER: new Set<SitePermission>(["conversation:read_assigned", "analytics:read"]),
};

const WORKSPACE_PERMISSION_SET = new Set<string>(WORKSPACE_PERMISSIONS);

export function hasWorkspacePermission(
  workspaceRole: TenantRole | null | undefined,
  permission: WorkspacePermission,
): boolean {
  if (!workspaceRole) return false;
  return WORKSPACE_ROLE_MAP[workspaceRole].has(permission);
}

export function hasSitePermission(
  siteRole: TenantRole | null | undefined,
  permission: SitePermission,
): boolean {
  if (!siteRole) return false;
  return SITE_ROLE_MAP[siteRole].has(permission);
}

/**
 * Deny-by-default permission check across workspace or site scopes.
 */
export function hasPermission(
  role: TenantRole | null | undefined,
  permission: Permission,
): boolean {
  if (!role) return false;
  if (WORKSPACE_PERMISSION_SET.has(permission)) {
    return hasWorkspacePermission(role, permission as WorkspacePermission);
  }
  return hasSitePermission(role, permission as SitePermission);
}

/**
 * Centralized server-side authorization assertion. Never rely on UI restrictions.
 */
export function assertPermission(
  role: TenantRole | null | undefined,
  permission: Permission,
): void {
  if (!hasPermission(role, permission)) {
    throw new AppError({
      code: "FORBIDDEN",
      message: "You do not have permission to perform this action.",
      statusCode: 403,
    });
  }
}

/**
 * Enforces strict role hierarchy when inviting, updating, or revoking members.
 * Only OWNER can manage OWNER/ADMIN; ADMIN can manage strictly lower roles (SUPERVISOR/AGENT/VIEWER).
 */
export function canManageTargetRole(actorRole: TenantRole, targetRole: TenantRole): boolean {
  if (!hasWorkspacePermission(actorRole, "team:manage")) return false;
  if (actorRole === "OWNER") return true;
  return ROLE_HIERARCHY[actorRole] > ROLE_HIERARCHY[targetRole];
}
