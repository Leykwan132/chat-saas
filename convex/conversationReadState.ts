import { Permission } from "../shared/permissions";
import { assertPartnerConversationPermission } from "./conversationVisibility";
import {
  canViewConversation,
  getConversationVisibility,
  matchesConversationVisibility,
} from "./conversationVisibility";
import { v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { action, query, type MutationCtx } from "./_generated/server";
import { mutation } from "./triggers";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { getAuthContext } from "./authUtils";
import { metaIndicatorPool } from "./inboxPools";
import { isConversationInAiReplyAudience } from "./leadRouting/audience";
import { setConversationAiEnabledHandler } from "./conversationAssignment";
import { setConversationLeadOwnerHandler } from "./conversationAssignment";

export const listForCurrentOrg = query({
  args: {
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const visibility = await getConversationVisibility(ctx);
    const { orgId, userId } = visibility;
    const isPersonal = !orgId || orgId === "personal";
    const result =
      visibility.assignedUserId !== undefined
        ? await ctx.db
            .query("conversations")
            .withIndex("by_orgId_and_assignedUserId_and_lastMessageAt", (q) =>
              q
                .eq("orgId", orgId)
                .eq("assignedUserId", visibility.assignedUserId!),
            )
            .order("desc")
            .paginate(args.paginationOpts)
        : isPersonal
          ? await ctx.db
              .query("conversations")
              .withIndex("by_userId_and_lastMessageAt", (q) =>
                q.eq("userId", userId),
              )
              .order("desc")
              .paginate(args.paginationOpts)
          : await ctx.db
              .query("conversations")
              .withIndex("by_orgId_and_lastMessageAt", (q) =>
                q.eq("orgId", orgId),
              )
              .order("desc")
              .paginate(args.paginationOpts);
    const page = [];
    for (const conversation of result.page) {
      if (
        conversation.service !== "playground" &&
        matchesConversationVisibility(visibility, conversation)
      )
        page.push(conversation);
    }
    return { ...result, page };
  },
});

export const get = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    await getAuthContext(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (conv === null || !(await canViewConversation(ctx, conv))) return null;
    let tags: string[] = [];
    let leadTemperature: "Hot" | "Warm" | "Cold" | undefined = undefined;
    if (conv.customerId !== undefined) {
      const cust = await ctx.db.get(conv.customerId);
      if (cust !== null) {
        tags = cust.tags ?? [];
        leadTemperature = cust.leadTemperature;
      }
    }
    return {
      ...conv,
      aiReplyAudienceEligible: await isConversationInAiReplyAudience(ctx, conv),
      tags,
      leadTemperature,
    };
  },
});

export type MarkReadResult = {
  markedRead: boolean;
  service: Doc<"conversations">["service"];
  latestInboundExternalId?: string;
};

export async function latestIncomingExternalId(
  ctx: MutationCtx,
  conversationId: Id<"conversations">,
): Promise<string | undefined> {
  const recent = await ctx.db
    .query("messages")
    .withIndex("by_conversationId_and_createdAt", (q) =>
      q.eq("conversationId", conversationId),
    )
    .order("desc")
    .take(50);
  return recent.find((m) => m.direction === "incoming" && m.externalId)
    ?.externalId;
}

export function markReadResult(
  markedRead: boolean,
  service: Doc<"conversations">["service"],
  latestInboundExternalId?: string,
): MarkReadResult {
  return latestInboundExternalId
    ? { markedRead, service, latestInboundExternalId }
    : { markedRead, service };
}

export const markRead = mutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args): Promise<MarkReadResult> => {
    await getAuthContext(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (conv === null || !(await canViewConversation(ctx, conv))) {
      throw new Error("Conversation not found");
    }
    if (conv.unreadCount === 0) {
      return markReadResult(false, conv.service);
    }
    await ctx.db.patch(args.conversationId, {
      unreadCount: 0,
      updatedAt: Date.now(),
    });
    return markReadResult(
      true,
      conv.service,
      await latestIncomingExternalId(ctx, args.conversationId),
    );
  },
});

export const markReadAndSendSeen = action({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args): Promise<void> => {
    const result: MarkReadResult = await ctx.runMutation(
      api.conversations.markRead,
      { conversationId: args.conversationId },
    );
    if (!result.markedRead || result.service === "playground") {
      return;
    }
    if (result.service === "whatsapp" && !result.latestInboundExternalId) {
      return;
    }
    await metaIndicatorPool.enqueueAction(
      ctx,
      internal.chat.inboxActions.internalSendMetaMarkSeen,
      {
        conversationId: args.conversationId,
        messageExternalId: result.latestInboundExternalId,
      },
    );
  },
});

export const ensureAssignedAgent = mutation({
  args: {
    conversationId: v.id("conversations"),
    agentId: v.id("agents"),
  },
  handler: async (ctx, args) => {
    const { orgId } = await getAuthContext(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (conv === null || !(await canViewConversation(ctx, conv))) {
      throw new Error("Conversation not found");
    }
    const agent = await ctx.db.get(args.agentId);
    if (agent === null || agent.orgId !== orgId) {
      throw new Error("Agent not found");
    }
    if (conv.assignedAgentId === args.agentId) return;
    await assertPartnerConversationPermission(ctx, Permission.CHATS_ASSIGN);
    await ctx.db.patch(args.conversationId, {
      assignedAgentId: args.agentId,
      updatedAt: Date.now(),
    });
  },
});

export const setAssignee = mutation({
  args: {
    conversationId: v.id("conversations"),
    assignee: v.union(
      v.object({ kind: v.literal("ai") }),
      v.object({ kind: v.literal("user"), workosUserId: v.string() }),
    ),
  },
  handler: async (ctx, args) => {
    if (args.assignee.kind === "ai") {
      await setConversationAiEnabledHandler(ctx, args.conversationId, true);
      return;
    }
    await setConversationLeadOwnerHandler(
      ctx,
      args.conversationId,
      args.assignee.workosUserId,
    );
  },
});

export const setConversationAiEnabled = mutation({
  args: {
    conversationId: v.id("conversations"),
    enabled: v.boolean(),
  },
  handler: async (ctx, args) => {
    await setConversationAiEnabledHandler(
      ctx,
      args.conversationId,
      args.enabled,
    );
  },
});
