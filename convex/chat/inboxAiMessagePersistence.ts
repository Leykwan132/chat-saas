import { v } from "convex/values";
import { internalMutation } from "../triggers";
import type { Id } from "../_generated/dataModel";
import { saveAiReply } from "./threads";
import { recordAiAssistedConversationAggregate } from "../agentOverviewAggregates";
import { normalizeCustomerFacingResponseFormatting } from "./responseFormatting";
import { handleWorkflowFollowUpOutbound } from "../workflowFollowUpRuntime";
import { markConversationAnalyticsDirty } from "../analyticsDirtyRequest";
import { canProcessWorkspaceActivity } from "../teamDeletion/access";
import { latestIncomingExternalId } from "./inboxPersistenceHelpers";
import { replyPersistResult } from "./inboxPersistenceHelpers";

export const internalPersistAiReplyMessages = internalMutation({
  args: {
    conversationId: v.id("conversations"),
    threadId: v.string(),
    messages: v.array(
      v.object({
        content: v.string(),
        externalId: v.optional(v.string()),
      }),
    ),
    llmModel: v.optional(v.string()),
    creditsCharged: v.optional(v.number()),
    sourceEventId: v.optional(v.string()),
    status: v.optional(v.union(v.literal("sent"), v.literal("failed"))),
    failureReason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const conv = await ctx.db.get(args.conversationId);
    if (conv === null) {
      console.warn("[inbox] persist AI reply skipped: conversation not found", {
        conversationId: args.conversationId,
      });
      return null;
    }
    if (!(await canProcessWorkspaceActivity(ctx, conv.orgId))) {
      console.warn("[inbox] persist AI reply skipped: workspace inactive", {
        conversationId: conv._id,
        orgId: conv.orgId,
      });
      return null;
    }

    const messages = args.messages
      .map((message) => ({
        ...message,
        content: normalizeCustomerFacingResponseFormatting(
          message.content,
        ).trim(),
      }))
      .filter((message) => message.content.length > 0);
    if (messages.length === 0) {
      console.warn("[inbox] persist AI reply skipped: empty after normalize", {
        conversationId: conv._id,
        inputCount: args.messages.length,
        inputPreview: args.messages.map((message) =>
          message.content.slice(0, 120),
        ),
      });
      return null;
    }
    console.info("[inbox] persist AI reply entering loop", {
      conversationId: conv._id,
      threadId: args.threadId,
      inputCount: args.messages.length,
      count: messages.length,
      status: args.status ?? "sent",
      messages: messages.map((message) => ({
        contentLength: message.content.length,
        head: message.content.slice(0, 120),
        hasExternalId: message.externalId !== undefined,
      })),
    });

    const channel = conv.channelId ? await ctx.db.get(conv.channelId) : null;
    const orgAddress =
      channel?.phoneNumberId ??
      channel?.igUserId ??
      channel?.pageId ??
      conv.orgAddress;
    const startedAt = Date.now();
    let lastAgentMessageId = "";
    let lastMessageId: Id<"messages"> | null = null;

    for (const [index, message] of messages.entries()) {
      const sentAt = startedAt + index;
      const creditsCharged = index === 0 ? args.creditsCharged : 0;
      const messageMetadata =
        args.llmModel !== undefined
          ? { llmModel: args.llmModel, creditsCharged: creditsCharged ?? 0 }
          : undefined;
      console.info("[inbox] persisting AI reply message", {
        conversationId: conv._id,
        threadId: args.threadId,
        index,
        total: messages.length,
        contentLength: message.content.length,
        hasExternalId: message.externalId !== undefined,
      });
      try {
        lastAgentMessageId = await saveAiReply(
          ctx,
          args.threadId,
          message.content,
          conv.assignedAgentId,
          sentAt,
          { messageMetadata },
        );
        lastMessageId = await ctx.db.insert("messages", {
          orgId: conv.orgId,
          conversationId: conv._id,
          channelId: conv.channelId,
          service: conv.service,
          externalId: message.externalId,
          orgAddress,
          contactAddress: conv.contactAddress,
          direction: "outgoing",
          agentId: conv.assignedAgentId,
          contentType: "text",
          content: message.content,
          agentMessageId: lastAgentMessageId,
          sourceEventId: args.sourceEventId,
          llmModel: args.llmModel,
          creditsCharged,
          status: args.status ?? "sent",
          ...(args.status === "failed" && args.failureReason
            ? { failureReason: args.failureReason }
            : {}),
          createdAt: sentAt,
        });
      } catch (err) {
        console.error("[inbox] persist AI reply message failed", {
          conversationId: conv._id,
          index,
          total: messages.length,
          error: err instanceof Error ? err.message : String(err),
        });
        throw err;
      }
      console.info("[inbox] persisted AI reply message", {
        conversationId: conv._id,
        index,
        agentMessageId: lastAgentMessageId,
        messageId: lastMessageId,
      });
    }

    console.info("[inbox] persisted AI reply messages after channel send", {
      conversationId: conv._id,
      count: messages.length,
      status: args.status ?? "sent",
      allHaveExternalId: messages.every(
        (message) => message.externalId !== undefined,
      ),
    });

    const lastContent = messages.at(-1)?.content ?? "";
    const lastMessageAt = startedAt + messages.length - 1;

    if (args.status === "failed") {
      await ctx.db.patch(conv._id, {
        lastMessageAt,
        lastMessagePreview: lastContent.slice(0, 140),
        lastMessageSentByAi: true,
        updatedAt: lastMessageAt,
      });
      return replyPersistResult(lastAgentMessageId, false, undefined);
    }

    if (conv.assignedAgentId !== undefined) {
      await recordAiAssistedConversationAggregate(ctx, {
        conversation: conv,
        agentId: conv.assignedAgentId,
        timestamp: startedAt,
      });
    }

    const markedRead = conv.unreadCount > 0;
    await ctx.db.patch(conv._id, {
      lastMessageAt,
      lastMessagePreview: lastContent.slice(0, 140),
      lastMessageSentByAi: true,
      unreadCount: 0,
      updatedAt: lastMessageAt,
    });
    await markConversationAnalyticsDirty(ctx, {
      conversationId: conv._id,
      earliestDirtyMessageAt: startedAt,
    });
    if (lastMessageId !== null) {
      await handleWorkflowFollowUpOutbound(ctx, lastMessageId);
    }

    return replyPersistResult(
      lastAgentMessageId,
      markedRead,
      markedRead ? await latestIncomingExternalId(ctx, conv._id) : undefined,
    );
  },
});
