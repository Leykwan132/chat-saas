import {
  Permission,
  PERMISSION_NAMES,
  PERMISSION_DESCRIPTIONS,
  type PermissionCategory,
  type PermissionSlug,
} from "../../../shared/permissions";

export type UiPermissionKey =
  | "kb"
  | "channels"
  | "automation"
  | "playground"
  | "analytics"
  | "chats"
  | "chats_takeover"
  | "customers"
  | "team"
  | "agents"
  | "billing"
  | "permissions"
  | "widgets_dsync"
  | "widgets_users_table"
  | "routing"
  | "followups"
  | "broadcast";

export type UiPermissionItem = {
  key: UiPermissionKey;
  label: string;
  description: string;
  category: PermissionCategory;
  type: "edit-view" | "view" | "edit";
};

export const CONSOLIDATED_ITEMS: UiPermissionItem[] = [
  // Inbox & Customers category
  {
    key: "chats",
    label: "Inbox",
    description:
      "Access to read, reply, tag, or reassign conversation threads.",
    category: "Inbox & Customers",
    type: "edit-view",
  },
  {
    key: "chats_takeover",
    label: PERMISSION_NAMES[Permission.CHATS_TAKEOVER],
    description: PERMISSION_DESCRIPTIONS[Permission.CHATS_TAKEOVER],
    category: "Inbox & Customers",
    type: "edit",
  },
  {
    key: "customers",
    label: "Customer List",
    description: "Access to view, create, or modify customer records.",
    category: "Inbox & Customers",
    type: "edit-view",
  },
  {
    key: "followups",
    label: "Follow-ups",
    description:
      "Access to view or configure automated customer follow-up rules.",
    category: "Inbox & Customers",
    type: "edit-view",
  },
  {
    key: "broadcast",
    label: "Broadcasts & Templates",
    description:
      "Access to view, create, or dispatch broadcast campaigns and message templates.",
    category: "Inbox & Customers",
    type: "edit-view",
  },
  // AI Agent category
  {
    key: "kb",
    label: "Knowledge Base",
    description:
      "Access to read, add, edit, or delete knowledge base documents.",
    category: "AI Agent",
    type: "edit-view",
  },
  {
    key: "channels",
    label: "Channels",
    description: "Access to view, connect, or disconnect messaging channels.",
    category: "AI Agent",
    type: "edit-view",
  },
  {
    key: "automation",
    label: "Automations",
    description: "Access to view, create, or update AI automation rules.",
    category: "AI Agent",
    type: "edit-view",
  },
  {
    key: "playground",
    label: "AI Playground",
    description: "Access to use and interact with the AI agent playground.",
    category: "AI Agent",
    type: "view",
  },
  {
    key: "analytics",
    label: "Analytics",
    description: "Access to view AI agent conversation performance metrics.",
    category: "AI Agent",
    type: "view",
  },
  {
    key: "agents",
    label: "AI Agents",
    description: "Access to create, configure, or delete AI agents.",
    category: "AI Agent",
    type: "edit",
  },
  // Team & Billing category
  {
    key: "team",
    label: "Team Members",
    description: "Access to view, invite, or manage organization members.",
    category: "Team & Billing",
    type: "edit-view",
  },
  {
    key: "billing",
    label: "Billing & Usage",
    description:
      "Access to view plan details, usage metrics, or purchase credits.",
    category: "Team & Billing",
    type: "edit-view",
  },
  {
    key: "permissions",
    label: "Full control",
    description: "Access to view and change role permission definitions.",
    category: "Team & Billing",
    type: "edit",
  },
  // People category
  {
    key: "routing",
    label: "Schedules & Lead Assignment",
    description:
      "Access to view teammate schedules and configure automated lead routing.",
    category: "People",
    type: "edit-view",
  },
];

const ITEM_PERMISSIONS: Record<
  UiPermissionKey,
  { read: PermissionSlug[]; manage: PermissionSlug[] }
> = {
  kb: {
    read: [Permission.KB_READ],
    manage: [Permission.KB_MANAGE],
  },
  channels: {
    read: [Permission.CHANNELS_READ],
    manage: [Permission.CHANNELS_MANAGE],
  },
  automation: {
    read: [Permission.AUTOMATION_READ],
    manage: [Permission.AUTOMATION_MANAGE],
  },
  playground: {
    read: [Permission.PLAYGROUND_ACCESS],
    manage: [],
  },
  analytics: {
    read: [Permission.ANALYTICS_READ],
    manage: [],
  },
  agents: {
    read: [Permission.AGENTS_MANAGE],
    manage: [Permission.AGENTS_CREATE, Permission.AGENTS_MANAGE],
  },
  chats: {
    read: [Permission.CHATS_READ, Permission.CHATS_REPLY, Permission.CHATS_TAG],
    manage: [
      Permission.CHATS_READ,
      Permission.CHATS_REPLY,
      Permission.CHATS_TAG,
      Permission.CHATS_ASSIGN,
    ],
  },
  chats_takeover: {
    read: [],
    manage: [Permission.CHATS_TAKEOVER],
  },
  customers: {
    read: [Permission.CUSTOMERS_READ],
    manage: [Permission.CUSTOMERS_MANAGE],
  },
  team: {
    read: [Permission.TEAM_READ],
    manage: [Permission.TEAM_MANAGE],
  },
  billing: {
    read: [Permission.BILLING_READ],
    manage: [Permission.BILLING_MANAGE],
  },
  permissions: {
    read: [],
    manage: [Permission.FULL_CONTROL],
  },
  widgets_dsync: {
    read: [],
    manage: [Permission.WIDGETS_DSYNC_MANAGE],
  },
  widgets_users_table: {
    read: [],
    manage: [Permission.WIDGETS_USERS_TABLE_MANAGE],
  },
  routing: {
    read: [Permission.AVAILABILITY_READ, Permission.ROUTING_READ],
    manage: [Permission.ROUTING_MANAGE],
  },
  followups: {
    read: [Permission.FOLLOWUPS_READ],
    manage: [Permission.FOLLOWUPS_MANAGE],
  },
  broadcast: {
    read: [Permission.BROADCAST_READ],
    manage: [Permission.BROADCAST_MANAGE],
  },
};

export function getAccessValue(
  key: UiPermissionKey,
  permissions: string[],
): "edit" | "view" | "none" {
  const mapping = ITEM_PERMISSIONS[key];
  if (!mapping) return "none";

  const hasAllManage =
    mapping.manage.length > 0 &&
    mapping.manage.every((p) => permissions.includes(p));
  const hasAllRead =
    mapping.read.length > 0 &&
    mapping.read.every((p) => permissions.includes(p));

  if (hasAllManage) {
    return "edit";
  }
  if (mapping.manage.length > 0 && mapping.read.length === 0) {
    return hasAllManage ? "edit" : "none";
  }
  if (mapping.read.length > 0 && mapping.manage.length === 0) {
    return hasAllRead ? "view" : "none";
  }

  if (hasAllRead) {
    return "view";
  }
  return "none";
}

export function getUpdatedPermissions(
  key: UiPermissionKey,
  value: "edit" | "view" | "none",
  currentPermissions: string[],
): string[] {
  const mapping = ITEM_PERMISSIONS[key];
  if (!mapping) return currentPermissions;

  const allItemSlugs = [...mapping.read, ...mapping.manage];
  let updated = currentPermissions.filter(
    (p) => !(allItemSlugs as string[]).includes(p),
  );

  if (value === "edit") {
    updated = [...updated, ...mapping.read, ...mapping.manage];
  } else if (value === "view") {
    updated = [...updated, ...mapping.read];
  }

  return Array.from(new Set(updated));
}
