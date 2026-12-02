"use node";

import { v } from "convex/values";
import { internalAction } from "../_generated/server";
import { internal } from "../_generated/api";
import { type ChannelSendPolicy } from "./channelSend";
import { sendAiReplyContent, type AiReplySendResult } from "./aiReplyDelivery";
import { normalizeAiReplyMessages } from "./aiReplyMessages";
import { channelMediaItemValidator } from "./inboxDeliveryHelpers";

export const internalSendAiReply = internalAction({
  args: {
    conversationId: v.id("conversations"),
    content: v.string(),
    mediaUrls: v.array(v.string()),
    mediaItems: v.optional(v.array(channelMediaItemValidator)),
    allowHumanAgentTag: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<AiReplySendResult> => {
    const ctxData = await ctx.runQuery(
      internal.chat.inbox.internalGetSendContext,
      { conversationId: args.conversationId },
    );
    if (ctxData === null) {
      return { ok: false, error: "Conversation not found", policy: "generic" };
    }
    return await sendAiReplyContent(
      ctx,
      ctxData.conversation,
      ctxData.channel,
      ctxData.customer,
      args,
    );
  },
});

export const internalSendAiReplyMessages = internalAction({
  args: {
    conversationId: v.id("conversations"),
    contents: v.array(v.string()),
    mediaUrls: v.array(v.string()),
    mediaItems: v.optional(v.array(channelMediaItemValidator)),
    allowHumanAgentTag: v.optional(v.boolean()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    ok: boolean;
    error?: string;
    policy?: ChannelSendPolicy;
    mediaSent: boolean;
    sentTextCount: number;
    textExternalIds: Array<string | null>;
    mediaExternalIds: string[];
  }> => {
    const ctxData = await ctx.runQuery(
      internal.chat.inbox.internalGetSendContext,
      { conversationId: args.conversationId },
    );
    if (ctxData === null) {
      return {
        ok: false,
        error: "Conversation not found",
        policy: "generic",
        mediaSent: false,
        sentTextCount: 0,
        textExternalIds: [],
        mediaExternalIds: [],
      };
    }
    if (!ctxData.conversation.assignToAiAgent) {
      return {
        ok: false,
        error: "AI replies are disabled for this conversation",
        policy: "generic",
        mediaSent: false,
        sentTextCount: 0,
        textExternalIds: [],
        mediaExternalIds: [],
      };
    }

    const contents = normalizeAiReplyMessages(args.contents);
    const mediaItems =
      args.mediaItems ?? args.mediaUrls.map((url) => ({ url }));
    const textExternalIds: Array<string | null> = [];
    let mediaExternalIds: string[] = [];
    let mediaSent = false;

    if (mediaItems.length > 0) {
      const mediaResult = await sendAiReplyContent(
        ctx,
        ctxData.conversation,
        ctxData.channel,
        ctxData.customer,
        {
          content: "",
          mediaUrls: args.mediaUrls,
          mediaItems,
          allowHumanAgentTag: args.allowHumanAgentTag,
        },
      );
      if (!mediaResult.ok) {
        return {
          ...mediaResult,
          mediaSent: (mediaResult.mediaExternalIds?.length ?? 0) > 0,
          sentTextCount: 0,
          textExternalIds,
          mediaExternalIds: mediaResult.mediaExternalIds ?? [],
        };
      }
      mediaSent = true;
      mediaExternalIds = mediaResult.mediaExternalIds ?? [];
    }

    for (const content of contents) {
      const result = await sendAiReplyContent(
        ctx,
        ctxData.conversation,
        ctxData.channel,
        ctxData.customer,
        {
          content,
          mediaUrls: [],
          allowHumanAgentTag: args.allowHumanAgentTag,
        },
      );
      if (!result.ok) {
        return {
          ...result,
          mediaSent,
          sentTextCount: textExternalIds.length,
          textExternalIds,
          mediaExternalIds,
        };
      }
      textExternalIds.push(result.textExternalId ?? null);
    }

    return {
      ok: true,
      mediaSent,
      sentTextCount: contents.length,
      textExternalIds,
      mediaExternalIds,
    };
  },
});
