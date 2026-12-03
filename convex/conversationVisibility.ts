import {
  Permission,
  ROLE_PERMISSIONS,
  resolvePermissionsForRole,
  type PermissionSlug,
} from "../shared/permissions";
import { v } from "convex/values";
import type { ActionCtx, MutationCtx, QueryCtx } from "./_generated/server";
import { internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { getAuthContext } from "./authUtils";

type DbCtx = QueryCtx | MutationCtx;
type ConversationScope = {
  orgId: string;
  userId?: string;
  assignedUserId?: string;
};
export type ConversationVisibility = {
  orgId: string;
  userId: string;
  assignedUserId?: string;
  canRead?: boolean;
  permissions?: PermissionSlug[];
};

export async function getConversationVisibility(
  ctx: DbCtx,
): Promise<ConversationVisibility> {
  const auth = await getAuthContext(ctx);
  const scope = { orgId: auth.orgId, userId: auth.userId };
  if (!auth.orgId || auth.orgId === "personal") return scope;
  const team = await ctx.db
    .query("teams")
    .withIndex("by_workosOrgId", (q) => q.eq("workosOrgId", auth.orgId))
    .unique();
  if (team === null) return scope;
  const organization = await ctx.db
    .query("whiteLabelPartnerOrganizations")
    .withIndex("by_teamId", (q) => q.eq("teamId", team._id))
    .unique();
  if (organization === null) return scope;
  const membership = await ctx.db
    .query("teamMemberships")
    .withIndex("by_userId_and_teamId", (q) =>
      q.eq("userId", auth.userDbId).eq("teamId", team._id),
    )
    .unique();
  if (membership === null) throw new Error("Workspace membership not found");
  const role =
    membership.role === "owner"
      ? "owner"
      : membership.role === "admin"
        ? "admin"
        : "member";
  const permissions = resolvePermissionsForRole(
    role,
    (team[`${role}Permissions`] ?? ROLE_PERMISSIONS[role]) as PermissionSlug[],
  );
  const resolved = {
    ...scope,
    permissions,
    canRead: permissions.includes(Permission.CHATS_READ),
  };
  return role === "member" && organization.memberAssignedChatsOnly
    ? { ...resolved, assignedUserId: auth.userId }
    : resolved;
}

export function matchesConversationVisibility(
  scope: ConversationVisibility,
  conversation: ConversationScope,
) {
  const personalScope = !scope.orgId || scope.orgId === "personal";
  const sameWorkspace = personalScope
    ? !conversation.orgId || conversation.orgId === "personal"
    : conversation.orgId === scope.orgId;
  return (
    scope.canRead !== false &&
    sameWorkspace &&
    (scope.assignedUserId === undefined ||
      conversation.assignedUserId === scope.assignedUserId)
  );
}

export async function canViewConversation(
  ctx: DbCtx,
  conversation: ConversationScope,
) {
  return matchesConversationVisibility(
    await getConversationVisibility(ctx),
    conversation,
  );
}

export async function assertConversationVisible(
  ctx: DbCtx,
  conversation: ConversationScope,
) {
  if (!(await canViewConversation(ctx, conversation)))
    throw new Error("Conversation not found");
}

export const assertVisible = internalQuery({
  args: {
    conversationId: v.id("conversations"),
    permission: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId);
    if (conversation === null) throw new Error("Conversation not found");
    await assertConversationVisible(ctx, conversation);
    if (args.permission !== undefined)
      await assertPartnerConversationPermission(
        ctx,
        args.permission as PermissionSlug,
      );
    return null;
  },
});

export async function assertConversationVisibleForAction(
  ctx: ActionCtx,
  conversationId: Id<"conversations">,
  permission?: PermissionSlug,
) {
  await ctx.runQuery(internal.conversationVisibility.assertVisible, {
    conversationId,
    ...(permission === undefined ? {} : { permission }),
  });
}

export async function assertPartnerConversationPermission(
  ctx: DbCtx,
  permission: PermissionSlug,
) {
  const visibility = await getConversationVisibility(ctx);
  if (
    visibility.permissions !== undefined &&
    !visibility.permissions.includes(permission)
  )
    throw new Error("Forbidden");
}
