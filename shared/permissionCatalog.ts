export const Permission = {
  // Knowledge Base
  KB_READ: "kb:read",
  KB_MANAGE: "kb:manage",
  // Channels
  CHANNELS_READ: "channels:read",
  CHANNELS_MANAGE: "channels:manage",
  // Automations
  AUTOMATION_READ: "automation:read",
  AUTOMATION_MANAGE: "automation:manage",
  // Playground
  PLAYGROUND_ACCESS: "playground:access",
  // Analytics
  ANALYTICS_READ: "analytics:read",
  // Chats
  CHATS_READ: "chats:read",
  CHATS_REPLY: "chats:reply",
  CHATS_ASSIGN: "chats:assign",
  CHATS_TAKEOVER: "chats:takeover",
  CHATS_TAG: "chats:tag",
  // People routing
  AVAILABILITY_READ: "availability:read",
  ROUTING_READ: "routing:read",
  ROUTING_MANAGE: "routing:manage",
  // Calendar
  CALENDAR_READ: "calendar:read",
  CALENDAR_MANAGE: "calendar:manage",
  // Customers
  CUSTOMERS_READ: "customers:read",
  CUSTOMERS_MANAGE: "customers:manage",
  // Team
  TEAM_READ: "team:read",
  TEAM_MANAGE: "team:manage",
  FULL_CONTROL: "full-control",
  // Agents
  AGENTS_CREATE: "agents:create",
  AGENTS_MANAGE: "agents:manage",
  // Billing
  BILLING_READ: "billing:read",
  BILLING_MANAGE: "billing:manage",
  // Permissions Management
  PERMISSIONS_MANAGE: "permissions:manage",
  // WorkOS Widgets (existing)
  WIDGETS_DSYNC_MANAGE: "widgets:dsync:manage",
  WIDGETS_USERS_TABLE_MANAGE: "widgets:users-table:manage",
  // Follow-ups & Broadcast
  FOLLOWUPS_READ: "followups:read",
  FOLLOWUPS_MANAGE: "followups:manage",
  BROADCAST_READ: "broadcast:read",
  BROADCAST_MANAGE: "broadcast:manage",
} as const;

export type PermissionSlug = (typeof Permission)[keyof typeof Permission];

/** All permission slugs as an array — useful for provisioning. */
export const ALL_PERMISSION_SLUGS: PermissionSlug[] = Object.values(Permission);

/** Human-readable permission names — useful for UI display */
export const PERMISSION_NAMES: Record<PermissionSlug, string> = {
  [Permission.KB_READ]: "View Knowledge Base",
  [Permission.KB_MANAGE]: "Manage Knowledge Base",
  [Permission.CHANNELS_READ]: "View Channels",
  [Permission.CHANNELS_MANAGE]: "Manage Channels",
  [Permission.AUTOMATION_READ]: "View Automations",
  [Permission.AUTOMATION_MANAGE]: "Manage Automations",
  [Permission.PLAYGROUND_ACCESS]: "Use AI Playground",
  [Permission.ANALYTICS_READ]: "View Analytics",
  [Permission.CHATS_READ]: "View Inbox & Conversations",
  [Permission.CHATS_REPLY]: "Reply in Inbox",
  [Permission.CHATS_ASSIGN]: "Assign Inbox Conversations",
  [Permission.CHATS_TAKEOVER]: "Take over from AI",
  [Permission.CHATS_TAG]: "Tag Inbox Conversations & Labels",
  [Permission.AVAILABILITY_READ]: "View Availability",
  [Permission.ROUTING_READ]: "View Lead Assignment",
  [Permission.ROUTING_MANAGE]: "Manage Availability & Lead Assignment",
  [Permission.CALENDAR_READ]: "View Calendar",
  [Permission.CALENDAR_MANAGE]: "Manage Calendar Events",
  [Permission.CUSTOMERS_READ]: "View Customer List",
  [Permission.CUSTOMERS_MANAGE]: "Manage Customer Details",
  [Permission.TEAM_READ]: "View Team Members",
  [Permission.TEAM_MANAGE]: "Manage Team Members",
  [Permission.FULL_CONTROL]: "Full Control",
  [Permission.AGENTS_CREATE]: "Create AI Agents",
  [Permission.AGENTS_MANAGE]: "Manage AI Agents",
  [Permission.BILLING_READ]: "View Billing & Usage",
  [Permission.BILLING_MANAGE]: "Manage Billing Settings",
  [Permission.PERMISSIONS_MANAGE]: "Manage Roles & Permissions",
  [Permission.WIDGETS_DSYNC_MANAGE]: "Manage Directory Sync Widget",
  [Permission.WIDGETS_USERS_TABLE_MANAGE]: "Manage Users Table Widget",
  [Permission.FOLLOWUPS_READ]: "View Follow-ups",
  [Permission.FOLLOWUPS_MANAGE]: "Manage Follow-ups",
  [Permission.BROADCAST_READ]: "View Broadcast",
  [Permission.BROADCAST_MANAGE]: "Manage Broadcast",
};

/** Human-readable permission descriptions — useful for UI display */
export const PERMISSION_DESCRIPTIONS: Record<PermissionSlug, string> = {
  [Permission.KB_READ]: "Access to view knowledge base documents and settings.",
  [Permission.KB_MANAGE]:
    "Access to add, update, or remove knowledge base documents.",
  [Permission.CHANNELS_READ]: "Access to view connected messaging channels.",
  [Permission.CHANNELS_MANAGE]:
    "Access to connect, disconnect, or edit messaging channels.",
  [Permission.AUTOMATION_READ]:
    "Access to view AI response settings and rules.",
  [Permission.AUTOMATION_MANAGE]:
    "Access to create and configure automation rules.",
  [Permission.PLAYGROUND_ACCESS]:
    "Access to interact with and test the AI agent playground.",
  [Permission.ANALYTICS_READ]:
    "Access to view agent conversation performance and analytics.",
  [Permission.CHATS_READ]: "Access to view conversations in the inbox.",
  [Permission.CHATS_REPLY]: "Access to send replies to customer chats.",
  [Permission.CHATS_ASSIGN]:
    "Access to reassign conversations to team members.",
  [Permission.CHATS_TAKEOVER]:
    "Pause AI replies for a conversation, with an optional time to resume.",
  [Permission.CHATS_TAG]:
    "Access to add or remove tags and labels on conversations.",
  [Permission.AVAILABILITY_READ]: "Access to view team availability.",
  [Permission.ROUTING_READ]: "Access to view lead assignment settings.",
  [Permission.ROUTING_MANAGE]:
    "Access to edit availability and lead assignment settings.",
  [Permission.CALENDAR_READ]: "Access to view shared team calendar events.",
  [Permission.CALENDAR_MANAGE]:
    "Access to create, edit, or delete shared team calendar events.",
  [Permission.CUSTOMERS_READ]: "Access to view the customer directory.",
  [Permission.CUSTOMERS_MANAGE]:
    "Access to create, edit, or delete customer information.",
  [Permission.TEAM_READ]: "Access to view organization members and roles.",
  [Permission.TEAM_MANAGE]: "Access to invite, remove, or modify team members.",
  [Permission.FULL_CONTROL]:
    "Full control over team roles, permissions, and ownership settings.",
  [Permission.AGENTS_CREATE]: "Access to create a brand new AI agent.",
  [Permission.AGENTS_MANAGE]:
    "Access to edit configurations or delete existing AI agents.",
  [Permission.BILLING_READ]:
    "Access to view billing plans, credits, and invoices.",
  [Permission.BILLING_MANAGE]:
    "Access to purchase credits, upgrade plan, or update billing.",
  [Permission.PERMISSIONS_MANAGE]:
    "Access to view and change permissions for roles.",
  [Permission.WIDGETS_DSYNC_MANAGE]:
    "Access to manage directory synchronization widget.",
  [Permission.WIDGETS_USERS_TABLE_MANAGE]:
    "Access to manage user list table widget.",
  [Permission.FOLLOWUPS_READ]:
    "Access to view customer follow-up configurations and logs.",
  [Permission.FOLLOWUPS_MANAGE]:
    "Access to create, edit, or delete customer follow-up rules.",
  [Permission.BROADCAST_READ]: "Access to view previous broadcast campaigns.",
  [Permission.BROADCAST_MANAGE]:
    "Access to trigger and blast new WhatsApp message broadcasts.",
};

/** Permission category mappings to group them nicely in the UI */
export type PermissionCategory =
  | "AI Agent"
  | "Inbox & Customers"
  | "Team & Billing"
  | "People"
  | "WorkOS Widgets";

export const PERMISSION_CATEGORIES: Record<PermissionSlug, PermissionCategory> =
  {
    [Permission.KB_READ]: "AI Agent",
    [Permission.KB_MANAGE]: "AI Agent",
    [Permission.CHANNELS_READ]: "AI Agent",
    [Permission.CHANNELS_MANAGE]: "AI Agent",
    [Permission.AUTOMATION_READ]: "AI Agent",
    [Permission.AUTOMATION_MANAGE]: "AI Agent",
    [Permission.PLAYGROUND_ACCESS]: "AI Agent",
    [Permission.ANALYTICS_READ]: "AI Agent",
    [Permission.AGENTS_CREATE]: "AI Agent",
    [Permission.AGENTS_MANAGE]: "AI Agent",

    [Permission.CHATS_READ]: "Inbox & Customers",
    [Permission.CHATS_REPLY]: "Inbox & Customers",
    [Permission.CHATS_ASSIGN]: "Inbox & Customers",
    [Permission.CHATS_TAKEOVER]: "Inbox & Customers",
    [Permission.CHATS_TAG]: "Inbox & Customers",
    [Permission.CUSTOMERS_READ]: "Inbox & Customers",
    [Permission.CUSTOMERS_MANAGE]: "Inbox & Customers",

    [Permission.AVAILABILITY_READ]: "People",
    [Permission.ROUTING_READ]: "People",
    [Permission.ROUTING_MANAGE]: "People",
    [Permission.CALENDAR_READ]: "People",
    [Permission.CALENDAR_MANAGE]: "People",

    [Permission.TEAM_READ]: "Team & Billing",
    [Permission.TEAM_MANAGE]: "Team & Billing",
    [Permission.FULL_CONTROL]: "Team & Billing",
    [Permission.BILLING_READ]: "Team & Billing",
    [Permission.BILLING_MANAGE]: "Team & Billing",
    [Permission.PERMISSIONS_MANAGE]: "Team & Billing",

    [Permission.WIDGETS_DSYNC_MANAGE]: "WorkOS Widgets",
    [Permission.WIDGETS_USERS_TABLE_MANAGE]: "WorkOS Widgets",

    [Permission.FOLLOWUPS_READ]: "Inbox & Customers",
    [Permission.FOLLOWUPS_MANAGE]: "Inbox & Customers",
    [Permission.BROADCAST_READ]: "Inbox & Customers",
    [Permission.BROADCAST_MANAGE]: "Inbox & Customers",
  };
