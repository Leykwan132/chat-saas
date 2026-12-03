import { v } from "convex/values";
import { internalMutation } from "../triggers";
import type { Doc } from "../_generated/dataModel";
import { saveAiReply } from "./threads";
import { recordAiAssistedConversationAggregate } from "../agentOverviewAggregates";
import { normalizeCustomerFacingResponseFormatting } from "./responseFormatting";
import { handleWorkflowFollowUpOutbound } from "../workflowFollowUpRuntime";
import { markConversationAnalyticsDirty } from "../analyticsDirtyRequest";
import { canProcessWorkspaceActivity } from "../teamDeletion/access";
import { latestIncomingExternalId } from "./inboxPersistenceHelpers";
import { replyPersistResult } from "./inboxPersistenceHelpers";

export const internalPersistAiReply = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    threadId: v.string(),
    content: v.string(),
    externalId: v.optional(v.string()),
    llmModel: v.optional(v.string()),
    creditsCharged: v.optional(v.number()),
    sourceEventId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const conv = await ctx.db.get(args.conversationId);
    if (conv === null) return null;
    if (!(await canProcessWorkspaceActivity(ctx, conv.orgId))) return null;

    const normalizedContent = normalizeCustomerFacingResponseFormatting(
      args.content,
    );
    const trimmed = normalizedContent.trim();
    const now = Date.now();
    const messageMetadata =
      args.llmModel !== undefined
        ? {
            llmModel: args.llmModel,
            creditsCharged: args.creditsCharged ?? 0,
          }
        : undefined;

    const agentMessageId = await saveAiReply(
      ctx,
      args.threadId,
      trimmed,
      conv.assignedAgentId,
      now,
      { messageMetadata },
    );

    const channel = conv.channelId ? await ctx.db.get(conv.channelId) : null;
    const orgAddress =
      channel?.phoneNumberId ??
      channel?.igUserId ??
      channel?.pageId ??
      conv.orgAddress;

    const messageId = await ctx.db.insert("messages", {
      orgId: conv.orgId,
      conversationId: conv._id,
      channelId: conv.channelId,
      service: conv.service,
      externalId: args.externalId,
      orgAddress,
      contactAddress: conv.contactAddress,
      direction: "outgoing",
      agentId: conv.assignedAgentId,
      contentType: "text",
      content: trimmed,
      agentMessageId,
      sourceEventId: args.sourceEventId,
      llmModel: args.llmModel,
      creditsCharged: args.creditsCharged,
      status: "sent",
      createdAt: now,
    });
    if (conv.assignedAgentId !== undefined) {
      await recordAiAssistedConversationAggregate(ctx, {
        conversation: conv,
        agentId: conv.assignedAgentId,
        timestamp: now,
      });
    }

    const markedRead = conv.unreadCount > 0;
    const patch: Partial<Doc<"conversations">> = {
      lastMessageAt: now,
      lastMessageSentByAi: true,
      unreadCount: 0,
      updatedAt: now,
    };
    const preview = trimmed.slice(0, 140);
    if (preview && preview.trim() !== "") {
      patch.lastMessagePreview = preview;
    }
    await ctx.db.patch(conv._id, patch);
    await markConversationAnalyticsDirty(ctx, {
      conversationId: conv._id,
      earliestDirtyMessageAt: now,
    });
    await handleWorkflowFollowUpOutbound(ctx, messageId);

    return replyPersistResult(
      agentMessageId,
      markedRead,
      markedRead ? await latestIncomingExternalId(ctx, conv._id) : undefined,
    );
  },
});
