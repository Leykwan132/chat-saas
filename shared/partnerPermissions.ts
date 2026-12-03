import {
  ALL_PERMISSION_SLUGS,
  Permission,
  resolvePermissionsForRole,
  type PermissionSlug,
} from "./permissions";

export type PartnerManagedRole = "admin" | "member";
export type PartnerOrganizationPermissions = {
  adminPermissions: PermissionSlug[];
  memberPermissions: PermissionSlug[];
  memberAssignedChatsOnly: boolean;
};

const ownerPermissions: PermissionSlug[] = [
  Permission.FULL_CONTROL,
  Permission.PERMISSIONS_MANAGE,
  Permission.WIDGETS_DSYNC_MANAGE,
  Permission.WIDGETS_USERS_TABLE_MANAGE,
];

export const PARTNER_MANAGED_PERMISSIONS = ALL_PERMISSION_SLUGS.filter(
  (permission) => !ownerPermissions.includes(permission),
);

export function canGrantPartnerPermission(
  role: PartnerManagedRole,
  permission: PermissionSlug,
) {
  return (
    PARTNER_MANAGED_PERMISSIONS.includes(permission) &&
    resolvePermissionsForRole(role, PARTNER_MANAGED_PERMISSIONS).includes(
      permission,
    )
  );
}

export function isRequiredPartnerPermission(
  role: PartnerManagedRole,
  permission: PermissionSlug,
  current: PermissionSlug[],
) {
  return resolvePermissionsForRole(
    role,
    current.filter((slug) => slug !== permission),
  ).includes(permission);
}

export function validatePartnerPermissions(
  role: PartnerManagedRole,
  permissions: string[],
): PermissionSlug[] {
  for (const permission of permissions) {
    if (!canGrantPartnerPermission(role, permission as PermissionSlug)) {
      throw new Error(`Permission is unavailable for ${role}: ${permission}`);
    }
  }
  return resolvePermissionsForRole(role, [
    ...new Set(permissions),
  ] as PermissionSlug[]);
}
