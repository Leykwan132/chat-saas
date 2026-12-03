import { Permission } from "../../shared/permissions";
("use node");

import { v } from "convex/values";
import { action, internalAction } from "../_generated/server";
import { internal } from "../_generated/api";
import { assertConversationVisibleForAction } from "../conversationVisibility";
import { getAuthContext } from "../authUtils";
import { metaReactionPool } from "../inboxPools";
import {
  sendMetaMarkSeen,
  sendMetaTypingOn,
  sendMetaTypingOff,
} from "./channelSend";
import type { MetaIndicatorActionResult } from "./inboxDeliveryHelpers";
import { reactionEmojiValidator } from "./inboxDeliveryHelpers";
import { isChannelConversation } from "./inboxDeliveryHelpers";
import { metaIndicatorActionResult } from "./inboxDeliveryHelpers";
import { skippedMetaIndicator } from "./inboxDeliveryHelpers";
import { formatUserDisplayName } from "./inboxDeliveryHelpers";

export const internalSendMetaMarkSeen = internalAction({
  args: {
    conversationId: v.id("conversations"),
    messageExternalId: v.optional(v.string()),
    requireAiHandled: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<MetaIndicatorActionResult> => {
    const ctxData = await ctx.runQuery(
      internal.chat.inbox.internalGetSendContext,
      { conversationId: args.conversationId },
    );
    if (ctxData === null) {
      return skippedMetaIndicator("conversation_not_found");
    }

    const { conversation, channel } = ctxData;
    if (!isChannelConversation(conversation)) {
      return skippedMetaIndicator("not_channel_conversation");
    }
    if (
      args.requireAiHandled === true &&
      (!conversation.assignToAiAgent || !conversation.assignedAgentId)
    ) {
      return skippedMetaIndicator("not_ai_handled");
    }

    const result = await sendMetaMarkSeen(conversation, channel, {
      messageExternalId: args.messageExternalId,
    });
    if (!result.ok) {
      console.warn("Failed to send Meta mark-seen indicator", {
        conversationId: args.conversationId,
        service: conversation.service,
        error: result.error,
      });
    }
    return metaIndicatorActionResult(result);
  },
});

export const internalSendMetaTypingOn = internalAction({
  args: {
    conversationId: v.id("conversations"),
    messageExternalId: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<MetaIndicatorActionResult> => {
    const ctxData = await ctx.runQuery(
      internal.chat.inbox.internalGetSendContext,
      { conversationId: args.conversationId },
    );
    if (ctxData === null) {
      return skippedMetaIndicator("conversation_not_found");
    }

    const { conversation, channel } = ctxData;
    if (!isChannelConversation(conversation)) {
      return skippedMetaIndicator("not_channel_conversation");
    }

    const result = await sendMetaTypingOn(conversation, channel, {
      messageExternalId: args.messageExternalId,
    });
    if (!result.ok) {
      console.warn("Failed to send Meta typing-on indicator", {
        conversationId: args.conversationId,
        service: conversation.service,
        error: result.error,
      });
    }
    return metaIndicatorActionResult(result);
  },
});

export const internalSendMetaTypingOff = internalAction({
  args: {
    conversationId: v.id("conversations"),
  },
  handler: async (ctx, args): Promise<MetaIndicatorActionResult> => {
    const ctxData = await ctx.runQuery(
      internal.chat.inbox.internalGetSendContext,
      { conversationId: args.conversationId },
    );
    if (ctxData === null) {
      return skippedMetaIndicator("conversation_not_found");
    }

    const { conversation, channel } = ctxData;
    if (!isChannelConversation(conversation)) {
      return skippedMetaIndicator("not_channel_conversation");
    }

    const result = await sendMetaTypingOff(conversation, channel);
    if (!result.ok) {
      console.warn("Failed to send Meta typing-off indicator", {
        conversationId: args.conversationId,
        service: conversation.service,
        error: result.error,
      });
    }
    return metaIndicatorActionResult(result);
  },
});

export const reactToMessage = action({
  args: {
    conversationId: v.id("conversations"),
    messageId: v.optional(v.id("messages")),
    agentMessageId: v.optional(v.string()),
    emoji: reactionEmojiValidator,
  },
  handler: async (ctx, args): Promise<void> => {
    await assertConversationVisibleForAction(
      ctx,
      args.conversationId,
      Permission.CHATS_REPLY,
    );
    const { orgId, userId } = await getAuthContext(ctx);
    const ctxData = await ctx.runQuery(
      internal.chat.inbox.internalGetSendContext,
      { conversationId: args.conversationId },
    );
    if (ctxData === null || ctxData.conversation.orgId !== orgId) {
      throw new Error("Conversation not found");
    }
    if (
      ctxData.conversation.service !== "whatsapp" &&
      ctxData.conversation.service !== "instagram" &&
      ctxData.conversation.service !== "messenger"
    ) {
      throw new Error(
        "Reactions are only supported for WhatsApp, Instagram, and Messenger",
      );
    }
    const target = await ctx.runQuery(
      internal.chat.reactions.internalResolveReactionTarget,
      {
        conversationId: args.conversationId,
        messageId: args.messageId,
        agentMessageId: args.agentMessageId,
      },
    );
    if (target === null || !target.externalId) {
      throw new Error("This message cannot be reacted to yet");
    }
    const currentUser = await ctx.runQuery(
      internal.users.internalGetByWorkosUserId,
      {
        workosUserId: userId,
      },
    );
    await metaReactionPool.enqueueAction(
      ctx,
      internal.chat.inboxActions.internalSendAndPersistReaction,
      {
        conversationId: args.conversationId,
        messageId: target.messageId,
        targetExternalId: target.externalId,
        emoji: args.emoji,
        source: "human",
        actorUserId: userId,
        actorName: formatUserDisplayName(currentUser, "Team member"),
      },
    );
  },
});
