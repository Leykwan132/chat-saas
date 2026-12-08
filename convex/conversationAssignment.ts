import {
  canViewConversation,
  assertPartnerConversationPermission,
} from "./conversationVisibility";
import { permissionsForCurrentUser } from "./appointmentBooking/access";
import { Permission } from "../shared/permissions";
import { v } from "convex/values";
import { internalQuery, type MutationCtx } from "./_generated/server";
import { mutation } from "./triggers";
import type { Id } from "./_generated/dataModel";
import { getAuthContext } from "./authUtils";
import { logConversationEvent } from "./conversationLogs";
import { markConversationAnalyticsDirty } from "./analyticsDirtyRequest";

export const setConversationLeadOwner = mutation({
  args: {
    conversationId: v.id("conversations"),
    workosUserId: v.string(),
  },
  handler: async (ctx, args) => {
    await setConversationLeadOwnerHandler(
      ctx,
      args.conversationId,
      args.workosUserId,
    );
  },
});

export async function setConversationAiEnabledHandler(
  ctx: MutationCtx,
  conversationId: Id<"conversations">,
  enabled: boolean,
) {
  const { orgId, userId } = await getAuthContext(ctx);
  const conv = await ctx.db.get(conversationId);
  if (
    conv === null ||
    !(await canViewConversation(ctx, conv)) ||
    ((!orgId || orgId === "personal") && conv.userId !== userId)
  ) {
    throw new Error("Conversation not found");
  }
  const permissions = await permissionsForCurrentUser(ctx);
  const requiredPermission = enabled
    ? Permission.CHATS_ASSIGN
    : Permission.CHATS_TAKEOVER;
  if (!permissions.includes(requiredPermission)) throw new Error("Forbidden");
  const patch: Record<string, any> = {
    assignToAiAgent: enabled,
    updatedAt: Date.now(),
  };
  await ctx.db.patch(conversationId, patch);
  await logConversationEvent(ctx, {
    conversationId,
    action: enabled ? "ai_enabled" : "ai_disabled",
  });
}

export async function setConversationLeadOwnerHandler(
  ctx: MutationCtx,
  conversationId: Id<"conversations">,
  workosUserId: string,
) {
  const { orgId, userId } = await getAuthContext(ctx);
  const conv = await ctx.db.get(conversationId);
  if (conv === null || !(await canViewConversation(ctx, conv))) {
    throw new Error("Conversation not found");
  }
  await assertPartnerConversationPermission(ctx, Permission.CHATS_ASSIGN);
  if (
    workosUserId !== userId &&
    !(await permissionsForCurrentUser(ctx)).includes(Permission.CHATS_ASSIGN)
  ) {
    throw new Error("Forbidden");
  }

  const team = await ctx.db
    .query("teams")
    .withIndex("by_workosOrgId", (q) => q.eq("workosOrgId", orgId))
    .unique();
  if (team === null) {
    throw new Error("Team not found");
  }

  const userRow = await ctx.db
    .query("users")
    .withIndex("by_workosUserId", (q) => q.eq("workosUserId", workosUserId))
    .unique();
  if (userRow === null) {
    throw new Error("User not found");
  }

  const membership = await ctx.db
    .query("teamMemberships")
    .withIndex("by_userId_and_teamId", (q) =>
      q.eq("userId", userRow._id).eq("teamId", team._id),
    )
    .unique();
  if (membership === null) {
    throw new Error("User is not a member of this team");
  }

  await ctx.db.patch(conversationId, {
    assignedUserId: workosUserId,
    updatedAt: Date.now(),
  });
  const nameParts = [userRow.firstName, userRow.lastName].filter(Boolean);
  const assigneeName =
    nameParts.length > 0 ? nameParts.join(" ") : userRow.email;

  await logConversationEvent(ctx, {
    conversationId,
    action: "assignee_changed",
    metadata: {
      assigneeUserId: workosUserId,
      assigneeName,
    },
  });
  await markConversationAnalyticsDirty(ctx, {
    conversationId,
  });
}

export const internalResolveAgentId = internalQuery({
  args: {
    orgId: v.string(),
    preferredAgentId: v.optional(v.id("agents")),
  },
  handler: async (ctx, args): Promise<Id<"agents"> | undefined> => {
    if (args.preferredAgentId) {
      const agent = await ctx.db.get(args.preferredAgentId);
      if (agent !== null && agent.orgId === args.orgId) {
        return args.preferredAgentId;
      }
    }
    const agents = await ctx.db
      .query("agents")
      .withIndex("by_orgId", (q) => q.eq("orgId", args.orgId))
      .collect();
    if (agents.length === 1) return agents[0]!._id;
    return undefined;
  },
});

export const MAX_TAGS_PER_CONVERSATION = 24;

export const MAX_TAG_LENGTH = 48;

export const addConversationTag = mutation({
  args: {
    conversationId: v.id("conversations"),
    tag: v.string(),
  },
  handler: async (ctx, args) => {
    await getAuthContext(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (conv === null || !(await canViewConversation(ctx, conv))) {
      throw new Error("Conversation not found");
    }
    await assertPartnerConversationPermission(ctx, Permission.CHATS_TAG);
    const normalized = args.tag.trim().slice(0, MAX_TAG_LENGTH);
    if (normalized.length === 0) {
      throw new Error("Tag cannot be empty");
    }
    const current = conv.tags ?? [];
    if (current.includes(normalized)) {
      return;
    }
    if (current.length >= MAX_TAGS_PER_CONVERSATION) {
      throw new Error("Too many tags on this conversation");
    }
    await ctx.db.patch(args.conversationId, {
      tags: [...current, normalized],
      updatedAt: Date.now(),
    });
    await logConversationEvent(ctx, {
      conversationId: args.conversationId,
      action: "tag_added",
      metadata: { tag: normalized },
    });
    await markConversationAnalyticsDirty(ctx, {
      conversationId: args.conversationId,
    });
  },
});

export const removeConversationTag = mutation({
  args: {
    conversationId: v.id("conversations"),
    tag: v.string(),
  },
  handler: async (ctx, args) => {
    await getAuthContext(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (conv === null || !(await canViewConversation(ctx, conv))) {
      throw new Error("Conversation not found");
    }
    await assertPartnerConversationPermission(ctx, Permission.CHATS_TAG);
    const current = conv.tags ?? [];
    await ctx.db.patch(args.conversationId, {
      tags: current.filter((t) => t !== args.tag),
      updatedAt: Date.now(),
    });
    await logConversationEvent(ctx, {
      conversationId: args.conversationId,
      action: "tag_removed",
      metadata: { tag: args.tag },
    });
    await markConversationAnalyticsDirty(ctx, {
      conversationId: args.conversationId,
    });
  },
});
