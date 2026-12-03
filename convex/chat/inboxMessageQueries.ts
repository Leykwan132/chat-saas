import { canViewConversation } from "../conversationVisibility";
import { v } from "convex/values";
import { query, internalQuery } from "../_generated/server";
import { internalMutation } from "../triggers";
import { components } from "../_generated/api";
import { syncStreams, vStreamArgs } from "@convex-dev/agent";
import {
  messageDocsToInboxUIMessages,
  listMessages,
} from "./inboxMessageMapping";
import { paginationOptsValidator } from "convex/server";
import { getAuthContext } from "../authUtils";

export const internalIsInboundMessageCurrent = internalQuery({
  args: {
    conversationId: v.id("conversations"),
    agentMessageId: v.string(),
    sourceMessageUpdatedAt: v.number(),
  },
  handler: async (ctx, args) => {
    const message = await ctx.db
      .query("messages")
      .withIndex("by_agentMessageId", (q) =>
        q.eq("agentMessageId", args.agentMessageId),
      )
      .order("desc")
      .first();
    return (
      message !== null &&
      message.conversationId === args.conversationId &&
      message.direction === "incoming" &&
      message.revokedAt === undefined &&
      (message.editedAt ?? message.createdAt) === args.sourceMessageUpdatedAt
    );
  },
});

export const internalMarkSyncLeadLabeled = internalMutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const conv = await ctx.db.get(args.conversationId);
    if (conv === null || conv.syncLeadLabeledAt !== undefined) {
      return;
    }
    await ctx.db.patch(args.conversationId, {
      syncLeadLabeledAt: Date.now(),
      updatedAt: Date.now(),
    });
  },
});

export const listThreadMessagesForInbox = query({
  args: {
    threadId: v.string(),
    conversationId: v.id("conversations"),
    paginationOpts: paginationOptsValidator,
    streamArgs: vStreamArgs,
  },
  handler: async (ctx, args) => {
    await getAuthContext(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (
      conv === null ||
      !(await canViewConversation(ctx, conv)) ||
      conv.threadId !== args.threadId
    ) {
      return {
        page: [],
        isDone: true,
        continueCursor: "",
        streams: undefined,
      };
    }

    const paginated = await listMessages(ctx, components.agent, args);
    const streams = await syncStreams(ctx, components.agent, args);
    return {
      ...paginated,
      page: await messageDocsToInboxUIMessages(
        ctx,
        args.conversationId,
        paginated.page,
      ),
      streams,
    };
  },
});

export const internalGetMessagesForSummary = internalQuery({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("messages")
      .withIndex("by_conversationId_and_createdAt", (q) =>
        q.eq("conversationId", args.conversationId),
      )
      .order("asc")
      .take(100);
  },
});
