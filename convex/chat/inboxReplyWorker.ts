import { internalAction } from "../_generated/server";
import { internal } from "../_generated/api";
import { handleReplyGenerationError } from "./replyCancellation";
import { prepareInboxReply } from "./inboxReplyPreparation";
import { generateInboxReply } from "./inboxReplyGeneration";
import { deliverInboxReply } from "./inboxReplyPersistence";
import { inboxReplyWorkerArgs } from "./inboxReplyWorkerArgs";

export const generateAiReplyWorker = internalAction({
  args: inboxReplyWorkerArgs.fields,
  handler: async (ctx, args) => {
    const prepared = await prepareInboxReply(ctx, args);
    if (!prepared) return;
    const { conv } = prepared;
    let typingActive = false;
    const turnTypingOff = async () => {
      if (!typingActive) return;
      try {
        await ctx.runAction(
          internal.chat.inboxActions.internalSendMetaTypingOff,
          { conversationId: conv._id },
        );
      } catch (error) {
        console.warn("Failed to turn off Meta typing indicator", {
          conversationId: conv._id,
          service: conv.service,
          error,
        });
      } finally {
        typingActive = false;
      }
    };

    try {
      try {
        const typingOnResult: { ok: boolean } = await ctx.runAction(
          internal.chat.inboxActions.internalSendMetaTypingOn,
          {
            conversationId: conv._id,
            messageExternalId: args.inboundExternalId,
          },
        );
        typingActive = typingOnResult.ok;
      } catch (error) {
        console.warn("Failed to turn on Meta typing indicator", {
          conversationId: conv._id,
          service: conv.service,
          error,
        });
      }

      const generated = await generateInboxReply(ctx, args, prepared);
      await deliverInboxReply(ctx, args, prepared, generated, turnTypingOff);
    } catch (error) {
      handleReplyGenerationError(error, {
        conversationId: conv._id,
        runId: args.replyRunId,
      });
    } finally {
      await turnTypingOff();
    }
  },
});
