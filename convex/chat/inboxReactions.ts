import { Permission } from "../../shared/permissions";
("use node");

import { v } from "convex/values";
import { action, internalAction } from "../_generated/server";
import { internal } from "../_generated/api";
import { assertConversationVisibleForAction } from "../conversationVisibility";
import { getAuthContext } from "../authUtils";
import { metaReactionPool } from "../inboxPools";
import { sendMetaReaction, removeMetaReaction } from "./channelSend";
import { isAllowedInboxReactionEmoji } from "../../shared/messageReactions";
import { reactionEmojiValidator } from "./inboxDeliveryHelpers";

export const removeReactionFromMessage = action({
  args: {
    conversationId: v.id("conversations"),
    messageId: v.id("messages"),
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
    const target = await ctx.runQuery(
      internal.chat.reactions.internalResolveReactionTarget,
      {
        conversationId: args.conversationId,
        messageId: args.messageId,
      },
    );
    if (target === null || !target.externalId) {
      throw new Error("This reaction cannot be removed");
    }
    await metaReactionPool.enqueueAction(
      ctx,
      internal.chat.inboxActions.internalRemoveAndPersistReaction,
      {
        conversationId: args.conversationId,
        messageId: target.messageId,
        targetExternalId: target.externalId,
        source: "human",
        actorUserId: userId,
      },
    );
  },
});

export const internalReactToLatestCustomerMessage = internalAction({
  args: {
    conversationId: v.id("conversations"),
    emoji: reactionEmojiValidator,
    actorAgentId: v.optional(v.id("agents")),
    actorName: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ ok: boolean; error?: string }> => {
    const target = await ctx.runQuery(
      internal.chat.reactions.internalGetLatestIncomingReactionTarget,
      { conversationId: args.conversationId },
    );
    if (target === null || !target.externalId) {
      return { ok: false, error: "No customer message available to react to" };
    }
    await metaReactionPool.enqueueAction(
      ctx,
      internal.chat.inboxActions.internalSendAndPersistReaction,
      {
        conversationId: args.conversationId,
        messageId: target.messageId,
        targetExternalId: target.externalId,
        emoji: args.emoji,
        source: "ai",
        actorAgentId: args.actorAgentId,
        actorName: args.actorName ?? "AI",
      },
    );
    return { ok: true };
  },
});

export const internalSendAndPersistReaction = internalAction({
  args: {
    conversationId: v.id("conversations"),
    messageId: v.id("messages"),
    targetExternalId: v.string(),
    emoji: v.string(),
    source: v.union(v.literal("human"), v.literal("ai")),
    actorUserId: v.optional(v.string()),
    actorAgentId: v.optional(v.id("agents")),
    actorName: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ ok: boolean; error?: string }> => {
    if (!isAllowedInboxReactionEmoji(args.emoji)) {
      return { ok: false, error: "Unsupported reaction emoji" };
    }
    const ctxData = await ctx.runQuery(
      internal.chat.inbox.internalGetSendContext,
      { conversationId: args.conversationId },
    );
    if (ctxData === null) {
      return { ok: false, error: "Conversation not found" };
    }
    const sendResult = await sendMetaReaction(
      ctxData.conversation,
      ctxData.channel,
      {
        targetExternalId: args.targetExternalId,
        emoji: args.emoji,
        whatsappCustomer: ctxData.customer ?? undefined,
      },
    );
    if (!sendResult.ok) {
      console.warn("Failed to send Meta reaction", {
        conversationId: args.conversationId,
        service: ctxData.conversation.service,
        error: sendResult.error,
      });
      return { ok: false, error: sendResult.error };
    }
    const persistResult = await ctx.runMutation(
      internal.chat.reactions.internalUpsertReaction,
      {
        conversationId: args.conversationId,
        messageId: args.messageId,
        emoji: args.emoji,
        source: args.source,
        actorUserId: args.actorUserId,
        actorAgentId: args.actorAgentId,
        actorName: args.actorName,
        externalReactionMessageId: sendResult.externalId,
      },
    );
    return persistResult.ok
      ? { ok: true }
      : { ok: false, error: persistResult.error };
  },
});

export const internalRemoveAndPersistReaction = internalAction({
  args: {
    conversationId: v.id("conversations"),
    messageId: v.id("messages"),
    targetExternalId: v.string(),
    source: v.union(v.literal("human"), v.literal("ai")),
    actorUserId: v.optional(v.string()),
    actorAgentId: v.optional(v.id("agents")),
  },
  handler: async (ctx, args): Promise<{ ok: boolean; error?: string }> => {
    const ctxData = await ctx.runQuery(
      internal.chat.inbox.internalGetSendContext,
      { conversationId: args.conversationId },
    );
    if (ctxData === null) {
      return { ok: false, error: "Conversation not found" };
    }
    const sendResult = await removeMetaReaction(
      ctxData.conversation,
      ctxData.channel,
      {
        targetExternalId: args.targetExternalId,
        whatsappCustomer: ctxData.customer ?? undefined,
      },
    );
    if (!sendResult.ok) {
      console.warn("Failed to remove Meta reaction", {
        conversationId: args.conversationId,
        service: ctxData.conversation.service,
        error: sendResult.error,
      });
      return { ok: false, error: sendResult.error };
    }
    const persistResult = await ctx.runMutation(
      internal.chat.reactions.internalRemoveReaction,
      {
        conversationId: args.conversationId,
        messageId: args.messageId,
        source: args.source,
        actorUserId: args.actorUserId,
        actorAgentId: args.actorAgentId,
      },
    );
    return persistResult.ok
      ? { ok: true }
      : { ok: false, error: persistResult.error };
  },
});
