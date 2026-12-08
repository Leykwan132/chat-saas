"use node";

import { Permission } from "../../shared/permissions";

import { v } from "convex/values";
import { action, internalAction } from "../_generated/server";
import { api, internal } from "../_generated/api";
import { assertConversationVisibleForAction } from "../conversationVisibility";
import { getAuthContext } from "../authUtils";
import {
  sendTextToChannel,
  sendMediaToChannel,
  sendTextAndImage,
  throwIfChannelSendFailed,
  type ChannelSendResult,
} from "./channelSend";
import type { ReplyPersistResult } from "./inboxDeliveryHelpers";
import { enqueueMetaMarkSeenIfRead } from "./inboxDeliveryHelpers";

export const sendReply = action({
  args: {
    conversationId: v.id("conversations"),
    content: v.optional(v.string()),
    clientIds: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args): Promise<{ agentMessageId: string }> => {
    await assertConversationVisibleForAction(
      ctx,
      args.conversationId,
      Permission.CHATS_REPLY,
    );
    const { orgId, userId } = await getAuthContext(ctx);
    const trimmed = (args.content ?? "").trim();
    const clientIds = args.clientIds ?? [];

    if (!trimmed && clientIds.length === 0) {
      throw new Error("Cannot send an empty message");
    }

    const ctxData = await ctx.runQuery(
      internal.chat.inbox.internalGetSendContext,
      {
        conversationId: args.conversationId,
      },
    );
    if (ctxData === null || ctxData.conversation.orgId !== orgId) {
      throw new Error("Conversation not found");
    }

    const { conversation, channel, customer } = ctxData;
    if (conversation.assignedAgentId === undefined) {
      throw new Error("Conversation has no assigned agent");
    }
    if (
      conversation.service !== "whatsapp" &&
      conversation.service !== "instagram" &&
      conversation.service !== "messenger" &&
      conversation.service !== "web"
    ) {
      throw new Error("Not a channel conversation");
    }

    const access = await ctx.runQuery(api.teamAccess.getCurrentUserAccess, {});
    const preserveAiAssignment = !access?.permissions.includes(
      Permission.CHATS_TAKEOVER,
    );
    const readyUploads =
      clientIds.length > 0
        ? await ctx.runMutation(
            internal.media.attachments.internalGetReadyUploads,
            {
              clientIds,
              orgId,
              userId,
            },
          )
        : [];

    const imageUrls = readyUploads.map(
      (u: { publicUrl: string }) => u.publicUrl,
    );
    const channelSendOptions = {
      allowHumanAgentTag: true as const,
      whatsappCustomer: customer ?? undefined,
    };
    const persistImages = readyUploads.map(
      (u: { publicUrl: string; mediaType: string }) => ({
        publicUrl: u.publicUrl,
        mediaType: u.mediaType,
      }),
    );

    const isMetaTextAndImage =
      (conversation.service === "instagram" ||
        conversation.service === "messenger") &&
      trimmed.length > 0 &&
      imageUrls.length > 0;

    if (isMetaTextAndImage) {
      const { imageResult, textResult } = await sendTextAndImage(
        conversation,
        channel,
        {
          text: trimmed,
          imageUrls,
          ...channelSendOptions,
        },
      );

      throwIfChannelSendFailed(imageResult);
      throwIfChannelSendFailed(textResult);

      const persistResult: ReplyPersistResult = await ctx.runMutation(
        internal.chat.inbox.internalPersistHumanReply,
        {
          conversationId: args.conversationId,
          content: trimmed,
          authorUserId: userId,
          externalId: textResult.externalId,
          images: persistImages,
          preserveAiAssignment,
          clientIds,
        },
      );
      await enqueueMetaMarkSeenIfRead(ctx, args.conversationId, persistResult);

      return { agentMessageId: persistResult.agentMessageId };
    }

    const result =
      imageUrls.length > 0
        ? await sendMediaToChannel(conversation, channel, {
            text: trimmed,
            imageUrls,
            ...channelSendOptions,
          })
        : await sendTextToChannel(
            conversation,
            channel,
            trimmed,
            channelSendOptions,
          );

    throwIfChannelSendFailed(result);

    const persistResult: ReplyPersistResult = await ctx.runMutation(
      internal.chat.inbox.internalPersistHumanReply,
      {
        conversationId: args.conversationId,
        content: trimmed,
        authorUserId: userId,
        externalId: result.externalId,
        images: persistImages,
        preserveAiAssignment,
      },
    );
    await enqueueMetaMarkSeenIfRead(ctx, args.conversationId, persistResult);

    return { agentMessageId: persistResult.agentMessageId };
  },
});

export const internalSendText = internalAction({
  args: {
    conversationId: v.id("conversations"),
    content: v.string(),
    allowHumanAgentTag: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<ChannelSendResult> => {
    const ctxData = await ctx.runQuery(
      internal.chat.inbox.internalGetSendContext,
      {
        conversationId: args.conversationId,
      },
    );
    if (ctxData === null) {
      return { ok: false, error: "Conversation not found", policy: "generic" };
    }

    return await sendTextToChannel(
      ctxData.conversation,
      ctxData.channel,
      args.content,
      {
        allowHumanAgentTag: args.allowHumanAgentTag ?? false,
        whatsappCustomer: ctxData.customer ?? undefined,
      },
    );
  },
});
