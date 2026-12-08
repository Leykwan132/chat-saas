import {
  DEFAULT_MEMBER_FEATURE_ACCESS,
  DEFAULT_OWNER_FEATURE_ACCESS,
} from "./teamAccessCatalog";

import { Permission, type PermissionSlug } from "./permissionCatalog";
export * from "./permissionCatalog";

export type FeatureAccessLevel = "none" | "view" | "edit";
export type TeamFeatureKey =
  | "agents"
  | "chats"
  | "team"
  | "invitations"
  | "billing";
export type TeamFeatureAccess = Record<TeamFeatureKey, FeatureAccessLevel>;

const ADMIN_AND_OWNER_ONLY_PERMISSIONS: PermissionSlug[] = [
  Permission.ANALYTICS_READ,
  Permission.AGENTS_CREATE,
];

const OWNER_ONLY_PERMISSIONS: PermissionSlug[] = [
  Permission.FULL_CONTROL,
  Permission.PERMISSIONS_MANAGE,
  Permission.WIDGETS_DSYNC_MANAGE,
  Permission.WIDGETS_USERS_TABLE_MANAGE,
];

export function mapFeatureAccessToPermissions(
  role: "owner" | "admin" | "member",
  access: TeamFeatureAccess,
): PermissionSlug[] {
  const permissions: PermissionSlug[] = [];

  // 1. Agents feature (Knowledge Base, Channels, Automations, Playground, Analytics)
  if (access.agents === "edit") {
    permissions.push(
      Permission.KB_READ,
      Permission.KB_MANAGE,
      Permission.CHANNELS_READ,
      Permission.CHANNELS_MANAGE,
      Permission.AUTOMATION_READ,
      Permission.AUTOMATION_MANAGE,
      Permission.PLAYGROUND_ACCESS,
      Permission.AGENTS_MANAGE,
    );
  } else if (access.agents === "view") {
    permissions.push(
      Permission.KB_READ,
      Permission.CHANNELS_READ,
      Permission.AUTOMATION_READ,
    );
  }

  if (access.agents !== "none" && role !== "member") {
    for (const slug of ADMIN_AND_OWNER_ONLY_PERMISSIONS) {
      permissions.push(slug);
    }
  }

  // 2. Chats feature (Chats, Customers)
  if (access.chats === "edit") {
    permissions.push(
      Permission.CHATS_READ,
      Permission.CHATS_REPLY,
      Permission.CHATS_TAG,
      Permission.CUSTOMERS_READ,
      Permission.CUSTOMERS_MANAGE,
    );
    // Members should never have permission to assign chats, follow-ups, or broadcasts by default
    if (role !== "member") {
      permissions.push(
        Permission.CHATS_ASSIGN,
        Permission.CHATS_TAKEOVER,
        Permission.FOLLOWUPS_READ,
        Permission.FOLLOWUPS_MANAGE,
        Permission.BROADCAST_READ,
        Permission.BROADCAST_MANAGE,
      );
    }
    permissions.push(Permission.AVAILABILITY_READ, Permission.CALENDAR_READ);
  } else if (access.chats === "view") {
    permissions.push(
      Permission.CHATS_READ,
      Permission.CUSTOMERS_READ,
      Permission.AVAILABILITY_READ,
      Permission.CALENDAR_READ,
    );
    if (role !== "member") {
      permissions.push(Permission.FOLLOWUPS_READ, Permission.BROADCAST_READ);
    }
  }

  // 3. Team feature
  if (access.team === "edit") {
    permissions.push(
      Permission.TEAM_READ,
      Permission.TEAM_MANAGE,
      Permission.ROUTING_READ,
      Permission.ROUTING_MANAGE,
    );
  } else if (access.team === "view") {
    permissions.push(Permission.TEAM_READ, Permission.ROUTING_READ);
  }

  // 4. Billing feature
  if (access.billing === "edit") {
    permissions.push(Permission.BILLING_READ, Permission.BILLING_MANAGE);
  } else if (access.billing === "view") {
    permissions.push(Permission.BILLING_READ);
  }

  if (role === "owner") {
    for (const slug of OWNER_ONLY_PERMISSIONS) {
      if (!permissions.includes(slug)) {
        permissions.push(slug);
      }
    }
  }

  return permissions;
}

/** Default permission sets per role — used when provisioning roles in WorkOS. */
export const ROLE_PERMISSIONS: Record<
  "owner" | "admin" | "member",
  readonly PermissionSlug[]
> = {
  owner: mapFeatureAccessToPermissions("owner", DEFAULT_OWNER_FEATURE_ACCESS),
  admin: [
    Permission.KB_READ,
    Permission.KB_MANAGE,
    Permission.CHANNELS_READ,
    Permission.CHANNELS_MANAGE,
    Permission.AUTOMATION_READ,
    Permission.AUTOMATION_MANAGE,
    Permission.PLAYGROUND_ACCESS,
    Permission.ANALYTICS_READ,
    Permission.CHATS_READ,
    Permission.CHATS_REPLY,
    Permission.CHATS_ASSIGN,
    Permission.CHATS_TAKEOVER,
    Permission.CHATS_TAG,
    Permission.AVAILABILITY_READ,
    Permission.ROUTING_READ,
    Permission.ROUTING_MANAGE,
    Permission.CALENDAR_READ,
    Permission.CALENDAR_MANAGE,
    Permission.CUSTOMERS_READ,
    Permission.CUSTOMERS_MANAGE,
    Permission.FOLLOWUPS_READ,
    Permission.FOLLOWUPS_MANAGE,
    Permission.BROADCAST_READ,
    Permission.BROADCAST_MANAGE,
    Permission.TEAM_READ,
    Permission.TEAM_MANAGE,
    Permission.AGENTS_CREATE,
    Permission.AGENTS_MANAGE,
    Permission.BILLING_READ,
  ],
  member: mapFeatureAccessToPermissions(
    "member",
    DEFAULT_MEMBER_FEATURE_ACCESS,
  ),
};

export function hasPermission(
  permissions: string[],
  required: PermissionSlug,
): boolean {
  return permissions.includes(required);
}

/** Applies role defaults and migrates legacy member routing grants. */
export function resolvePermissionsForRole(
  role: "owner" | "admin" | "member",
  stored: readonly PermissionSlug[],
): PermissionSlug[] {
  if (role === "owner") {
    const permissions = [...stored];
    if (!permissions.includes(Permission.FULL_CONTROL)) {
      permissions.push(Permission.FULL_CONTROL);
    }
    if (!permissions.includes(Permission.AVAILABILITY_READ)) {
      permissions.push(Permission.AVAILABILITY_READ);
    }
    if (!permissions.includes(Permission.ROUTING_READ)) {
      permissions.push(Permission.ROUTING_READ);
    }
    if (!permissions.includes(Permission.ROUTING_MANAGE)) {
      permissions.push(Permission.ROUTING_MANAGE);
    }
    if (!permissions.includes(Permission.CALENDAR_READ)) {
      permissions.push(Permission.CALENDAR_READ);
    }
    if (!permissions.includes(Permission.CALENDAR_MANAGE)) {
      permissions.push(Permission.CALENDAR_MANAGE);
    }
    if (!permissions.includes(Permission.FOLLOWUPS_READ)) {
      permissions.push(Permission.FOLLOWUPS_READ);
    }
    if (!permissions.includes(Permission.FOLLOWUPS_MANAGE)) {
      permissions.push(Permission.FOLLOWUPS_MANAGE);
    }
    if (!permissions.includes(Permission.BROADCAST_READ)) {
      permissions.push(Permission.BROADCAST_READ);
    }
    if (!permissions.includes(Permission.BROADCAST_MANAGE)) {
      permissions.push(Permission.BROADCAST_MANAGE);
    }
    return permissions;
  }

  if (role === "admin") {
    const permissions = [...stored];
    if (!permissions.includes(Permission.AVAILABILITY_READ)) {
      permissions.push(Permission.AVAILABILITY_READ);
    }
    if (!permissions.includes(Permission.ROUTING_READ)) {
      permissions.push(Permission.ROUTING_READ);
    }
    if (!permissions.includes(Permission.ROUTING_MANAGE)) {
      permissions.push(Permission.ROUTING_MANAGE);
    }
    if (!permissions.includes(Permission.CALENDAR_READ)) {
      permissions.push(Permission.CALENDAR_READ);
    }
    if (!permissions.includes(Permission.CALENDAR_MANAGE)) {
      permissions.push(Permission.CALENDAR_MANAGE);
    }
    if (!permissions.includes(Permission.FOLLOWUPS_READ)) {
      permissions.push(Permission.FOLLOWUPS_READ);
    }
    if (!permissions.includes(Permission.FOLLOWUPS_MANAGE)) {
      permissions.push(Permission.FOLLOWUPS_MANAGE);
    }
    if (!permissions.includes(Permission.BROADCAST_READ)) {
      permissions.push(Permission.BROADCAST_READ);
    }
    if (!permissions.includes(Permission.BROADCAST_MANAGE)) {
      permissions.push(Permission.BROADCAST_MANAGE);
    }
    if (!permissions.includes(Permission.AGENTS_CREATE)) {
      permissions.push(Permission.AGENTS_CREATE);
    }
    return permissions;
  }

  const permissions = stored.filter(
    (slug) =>
      slug !== Permission.ROUTING_READ &&
      slug !== Permission.ROUTING_MANAGE &&
      slug !== Permission.CALENDAR_MANAGE &&
      slug !== Permission.FOLLOWUPS_READ &&
      slug !== Permission.FOLLOWUPS_MANAGE &&
      slug !== Permission.BROADCAST_READ &&
      slug !== Permission.BROADCAST_MANAGE &&
      slug !== Permission.ANALYTICS_READ,
  );
  const hasChats =
    permissions.includes(Permission.CHATS_READ) ||
    permissions.includes(Permission.CHATS_REPLY);
  if (hasChats && !permissions.includes(Permission.AVAILABILITY_READ)) {
    permissions.push(Permission.AVAILABILITY_READ);
  }
  if (hasChats && !permissions.includes(Permission.CALENDAR_READ)) {
    permissions.push(Permission.CALENDAR_READ);
  }
  return permissions;
}
