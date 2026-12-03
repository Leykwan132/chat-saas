import { v } from "convex/values";
import { internalQuery } from "../_generated/server";
import { internalMutation } from "../triggers";
import type { Id } from "../_generated/dataModel";
import { INBOX_IMAGE_PLACEHOLDER } from "../../shared/inboxAttachments";
import { saveAiReply, inferMediaMimeType } from "./threads";
import { logConversationEvent } from "../conversationLogs";
import { recordAiAssistedConversationAggregate } from "../agentOverviewAggregates";
import {
  ensureWorkflowForAgent,
  workflowHasHumanEscalationNode,
} from "../workflowCore";
import { handleWorkflowFollowUpOutbound } from "../workflowFollowUpRuntime";
import { markConversationAnalyticsDirty } from "../analyticsDirtyRequest";
import { canProcessWorkspaceActivity } from "../teamDeletion/access";
import { notifyHumanEscalation } from "../telegramNotifications/events";
import { channelMediaItemValidator } from "./inboxPersistenceHelpers";
import { contentTypeForMediaItem } from "./inboxPersistenceHelpers";
import { latestIncomingExternalId } from "./inboxPersistenceHelpers";
import { replyPersistResult } from "./inboxPersistenceHelpers";

export const internalPersistAiMediaReply = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    threadId: v.string(),
    mediaUrls: v.array(v.string()),
    mediaItems: v.optional(v.array(channelMediaItemValidator)),
    externalIds: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const conv = await ctx.db.get(args.conversationId);
    if (conv === null) return null;
    if (!(await canProcessWorkspaceActivity(ctx, conv.orgId))) return null;

    const now = Date.now();
    const channel = conv.channelId ? await ctx.db.get(conv.channelId) : null;
    const orgAddress =
      channel?.phoneNumberId ??
      channel?.igUserId ??
      channel?.pageId ??
      conv.orgAddress;

    const mediaItems =
      args.mediaItems ??
      args.mediaUrls.map((url) => ({
        url,
        mediaType: inferMediaMimeType(url),
      }));
    const inboxAttachments = mediaItems.map((item) => ({
      url: item.url,
      mediaType: item.mediaType ?? inferMediaMimeType(item.url),
      type: "image" as const,
    }));
    const agentMessageId = await saveAiReply(
      ctx,
      args.threadId,
      INBOX_IMAGE_PLACEHOLDER,
      conv.assignedAgentId,
      now,
      { inboxAttachments },
    );
    let latestMessageId: Id<"messages"> | undefined;

    for (let i = 0; i < mediaItems.length; i++) {
      const item = mediaItems[i]!;
      const externalId = args.externalIds[i] ?? undefined;
      latestMessageId = await ctx.db.insert("messages", {
        orgId: conv.orgId,
        conversationId: conv._id,
        channelId: conv.channelId,
        service: conv.service,
        externalId,
        orgAddress,
        contactAddress: conv.contactAddress,
        direction: "outgoing",
        agentId: conv.assignedAgentId,
        contentType: contentTypeForMediaItem(item),
        content: item.url,
        mediaUrl: item.url,
        agentMessageId,
        status: "sent",
        createdAt: now,
      });
    }
    if (conv.assignedAgentId !== undefined) {
      await recordAiAssistedConversationAggregate(ctx, {
        conversation: conv,
        agentId: conv.assignedAgentId,
        timestamp: now,
      });
    }

    const markedRead = conv.unreadCount > 0;
    await ctx.db.patch(conv._id, {
      lastMessageAt: now,
      lastMessagePreview: "📎 Media",
      lastMessageSentByAi: true,
      unreadCount: 0,
      updatedAt: now,
    });
    await markConversationAnalyticsDirty(ctx, {
      conversationId: conv._id,
      earliestDirtyMessageAt: now,
    });
    if (latestMessageId)
      await handleWorkflowFollowUpOutbound(ctx, latestMessageId);

    return replyPersistResult(
      agentMessageId,
      markedRead,
      markedRead ? await latestIncomingExternalId(ctx, conv._id) : undefined,
    );
  },
});

export const internalEscalateConversation = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    question: v.string(),
    context: v.string(),
    sourceAgentMessageId: v.string(),
  },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const conv = await ctx.db.get(args.conversationId);
    if (!conv?.assignedAgentId) return false;
    if (conv.escalation !== undefined) return false;

    const agent = await ctx.db.get(conv.assignedAgentId);
    if (agent === null) {
      return false;
    }
    const workflow = await ensureWorkflowForAgent(ctx, agent);
    const escalationAvailable = await workflowHasHumanEscalationNode(
      ctx,
      workflow._id,
    );
    if (!escalationAvailable) {
      return false;
    }
    const sourceMessage = await ctx.db
      .query("messages")
      .withIndex("by_agentMessageId", (q) =>
        q.eq("agentMessageId", args.sourceAgentMessageId),
      )
      .order("desc")
      .first();
    if (
      sourceMessage === null ||
      sourceMessage.conversationId !== args.conversationId ||
      sourceMessage.direction !== "incoming"
    ) {
      throw new Error("Escalation source message was not found");
    }
    const sourceMessageId = sourceMessage._id;
    const now = Date.now();
    await ctx.db.patch(args.conversationId, {
      status: "requires_user_input",
      assignToAiAgent: false,
      escalation: {
        question: args.question,
        context: args.context,
        escalatedAt: now,
        sourceMessageId,
      },
      updatedAt: now,
    });
    await logConversationEvent(ctx, {
      conversationId: args.conversationId,
      action: "escalation_raised",
      actor: {
        type: "ai",
        name: agent.name,
        agentId: agent._id,
      },
      metadata: {
        question: args.question,
        context: args.context,
        sourceMessageId,
      },
    });
    await markConversationAnalyticsDirty(ctx, {
      conversationId: args.conversationId,
    });
    await notifyHumanEscalation(
      ctx,
      agent._id,
      args.conversationId,
      agent.name,
    );
    return true;
  },
});

export const internalGetSendContext = internalQuery({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const conv = await ctx.db.get(args.conversationId);
    if (conv === null || !conv.channelId) return null;
    const channel = await ctx.db.get(conv.channelId);
    if (channel === null) return null;
    const customer = conv.customerId ? await ctx.db.get(conv.customerId) : null;
    return {
      conversation: conv,
      channel,
      customer: customer?.orgId === conv.orgId ? customer : null,
    };
  },
});

export const internalGetOrgByWorkosId = internalQuery({
  args: { orgId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("teams")
      .withIndex("by_workosOrgId", (q) => q.eq("workosOrgId", args.orgId))
      .unique();
  },
});

export const internalGetConversation = internalQuery({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.conversationId);
  },
});
