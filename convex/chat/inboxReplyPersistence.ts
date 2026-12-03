import { internal } from "../_generated/api";

import { metaIndicatorPool } from "../inboxPools";
import { toChannelMediaItems } from "./aiReplyMedia";

import type { ActionCtx } from "../_generated/server";
import type { InboxReplyWorkerArgs } from "./inboxReplyWorkerArgs";
import type { PreparedInboxReply } from "./inboxReplyPreparation";
import type { generateInboxReply } from "./inboxReplyGeneration";

export async function deliverInboxReply(
  ctx: ActionCtx,
  args: InboxReplyWorkerArgs,
  prepared: PreparedInboxReply,
  generated: Awaited<ReturnType<typeof generateInboxReply>>,
  turnTypingOff: () => Promise<void>,
) {
  const { conv, agent } = prepared;
  const { replyMessages, plannedMediaItems } = generated;
  const convAfterGeneration = await ctx.runQuery(
    internal.chat.inbox.internalGetConversation,
    { conversationId: args.conversationId },
  );
  if (
    !(await ctx.runQuery(internal.leadRouting.audience.canReplyToConversation, {
      conversationId: conv._id,
    }))
  )
    return;
  if (
    convAfterGeneration === null ||
    convAfterGeneration.status === "closed" ||
    !convAfterGeneration.assignToAiAgent
  ) {
    console.info(
      "[inbox] ai reply worker stopped after generation: conversation gate",
      {
        conversationId: conv._id,
        found: convAfterGeneration !== null,
        status: convAfterGeneration?.status,
        assignToAiAgent: convAfterGeneration?.assignToAiAgent,
        replyCount: replyMessages.length,
      },
    );
    return;
  }
  if (
    !(await ctx.runQuery(internal.teamDeletion.access.canProcess, {
      orgId: conv.orgId,
    }))
  ) {
    console.info(
      "[inbox] ai reply worker stopped after generation: workspace inactive",
      {
        conversationId: conv._id,
        replyCount: replyMessages.length,
      },
    );
    return;
  }
  if (
    args.promptMessageId !== undefined &&
    args.sourceMessageUpdatedAt !== undefined &&
    !(await ctx.runQuery(internal.chat.inbox.internalIsInboundMessageCurrent, {
      conversationId: args.conversationId,
      agentMessageId: args.promptMessageId,
      sourceMessageUpdatedAt: args.sourceMessageUpdatedAt,
    }))
  ) {
    console.info(
      "[inbox] ai reply worker stopped after generation: stale prompt",
      {
        conversationId: conv._id,
        replyCount: replyMessages.length,
      },
    );
    return;
  }

  const allMediaItems = plannedMediaItems;
  const channelMediaItems = toChannelMediaItems(allMediaItems);

  const allMediaUrls = allMediaItems.map((item) => item.url);
  if (replyMessages.length === 0 && allMediaItems.length === 0) {
    console.info(
      "[inbox] ai reply worker stopped after generation: nothing to send",
      {
        conversationId: conv._id,
      },
    );
    return;
  }
  let usage: { llmModel: string; creditsCharged: number };
  if (
    args.replyRunId &&
    !(await ctx.runMutation(internal.inboundReplyRuns.beginDelivery, {
      runId: args.replyRunId,
    }))
  )
    return;
  try {
    usage = await ctx.runMutation(internal.credits.internalDeductCredits, {
      workosUserId: agent.userId,
      modelId: agent.model,
      conversationId: conv._id,
      agentId: conv.assignedAgentId,
      reason: `AI reply in ${conv.service} conversation`,
    });
  } catch (error) {
    console.error("AI reply skipped: credit deduction failed", {
      conversationId: args.conversationId,
      error,
    });
    return;
  }

  await turnTypingOff();

  const sendResult: {
    ok: boolean;
    error?: string;
    policy?: string;
    mediaSent: boolean;
    sentTextCount: number;
    textExternalIds: Array<string | null>;
    mediaExternalIds: string[];
  } | null = await ctx
    .runAction(internal.chat.inboxActions.internalSendAiReplyMessages, {
      conversationId: conv._id,
      contents: replyMessages,
      mediaUrls: allMediaUrls,
      mediaItems: channelMediaItems,
      allowHumanAgentTag: false,
    })
    .catch(async (error) => {
      const failureReason =
        error instanceof Error ? error.message : "Channel delivery failed";
      if (replyMessages.length > 0) {
        await ctx.runMutation(
          internal.chat.inbox.internalPersistAiReplyMessages,
          {
            conversationId: conv._id,
            threadId: conv.threadId,
            messages: replyMessages.map((content) => ({ content })),
            llmModel: usage.llmModel,
            creditsCharged: usage.creditsCharged,
            sourceEventId: args.avatarSourceEventId,
            status: "failed",
            failureReason,
          },
        );
      }
      console.error("AI reply not sent to channel:", failureReason, {
        conversationId: conv._id,
        service: conv.service,
      });
      return null;
    });
  if (sendResult === null) return;
  const enqueueMetaMarkSeenIfRead = async (
    persistResult: {
      markedRead: boolean;
      latestInboundExternalId?: string;
    } | null,
  ) => {
    if (!persistResult?.markedRead) return;
    await metaIndicatorPool.enqueueAction(
      ctx,
      internal.chat.inboxActions.internalSendMetaMarkSeen,
      {
        conversationId: conv._id,
        messageExternalId: persistResult.latestInboundExternalId,
      },
    );
  };

  if (sendResult.mediaSent && allMediaUrls.length > 0) {
    const sentMediaCount = sendResult.ok
      ? allMediaUrls.length
      : sendResult.mediaExternalIds.length;
    const persistResult: {
      markedRead: boolean;
      latestInboundExternalId?: string;
    } | null = await ctx.runMutation(
      internal.chat.inbox.internalPersistAiMediaReply,
      {
        conversationId: conv._id,
        threadId: conv.threadId,
        mediaUrls: allMediaUrls.slice(0, sentMediaCount),
        mediaItems: channelMediaItems.slice(0, sentMediaCount),
        externalIds: sendResult.mediaExternalIds ?? [],
      },
    );
    await enqueueMetaMarkSeenIfRead(persistResult);
  }

  const sentMessages = replyMessages
    .slice(0, sendResult.sentTextCount)
    .map((content, index) => ({
      content,
      ...(sendResult.textExternalIds[index]
        ? { externalId: sendResult.textExternalIds[index] as string }
        : {}),
    }));
  if (sentMessages.length > 0) {
    const persistResult: {
      markedRead: boolean;
      latestInboundExternalId?: string;
    } | null = await ctx.runMutation(
      internal.chat.inbox.internalPersistAiReplyMessages,
      {
        conversationId: conv._id,
        threadId: conv.threadId,
        messages: sentMessages,
        llmModel: usage.llmModel,
        creditsCharged: usage.creditsCharged,
        sourceEventId: args.avatarSourceEventId,
      },
    );
    console.info("[inbox] ai reply worker persisted sent messages", {
      conversationId: conv._id,
      count: sentMessages.length,
      persisted: persistResult !== null,
    });
    await enqueueMetaMarkSeenIfRead(persistResult);
  } else {
    console.warn("[inbox] ai reply worker skipping persist: no sent messages", {
      conversationId: conv._id,
      replyCount: replyMessages.length,
      sendOk: sendResult.ok,
      sentTextCount: sendResult.sentTextCount,
    });
  }

  if (!sendResult.ok) {
    console.error("AI reply not sent to channel:", sendResult.error, {
      conversationId: conv._id,
      service: conv.service,
    });
    return;
  }
  if (args.replyRunId)
    await ctx.runMutation(internal.inboundReplyRuns.delivered, {
      runId: args.replyRunId,
    });
}
