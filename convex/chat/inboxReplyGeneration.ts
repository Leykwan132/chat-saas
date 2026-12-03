import { groupedReplyContext } from "./inboundReplyInput";
import { assertCurrentReplyRun } from "./inboundReplyToolGuards";

import {
  generateWorkflowActionPlan,
  hasWorkflowActionMatches,
  resolveWorkflowActionPlanMedia,
  resolveWorkflowActionPlanText,
  workflowActionPlanReplyPromptArgs,
} from "./workflowActionPlanner";

import { splitAiReplyMessages } from "./aiReplyMessages";
import { applyBookingReplyGate } from "./applyBookingReply";

import type { ActionCtx } from "../_generated/server";
import type { InboxReplyWorkerArgs } from "./inboxReplyWorkerArgs";
import type { PreparedInboxReply } from "./inboxReplyPreparation";

export async function generateInboxReply(
  ctx: ActionCtx,
  args: InboxReplyWorkerArgs,
  prepared: PreparedInboxReply,
) {
  const {
    conv,
    promptArgs,
    workflowRuntimeContext,
    configuredAgent,
    groupedInput,
    activeBooking,
    bookingBeforeReply,
  } = prepared;
  const workflowActionPlan = await generateWorkflowActionPlan(
    ctx,
    conv.threadId,
    promptArgs,
    workflowRuntimeContext,
  );
  if (args.replyRunId) await assertCurrentReplyRun(ctx, args.replyRunId);
  const hasMatches = hasWorkflowActionMatches(workflowActionPlan);
  const plannedMediaItems = hasMatches
    ? resolveWorkflowActionPlanMedia(workflowActionPlan, workflowRuntimeContext)
    : [];
  const plannedWorkflowText = hasMatches
    ? resolveWorkflowActionPlanText(workflowActionPlan, workflowRuntimeContext)
    : null;

  let replyMessages: string[];

  if (hasMatches && plannedWorkflowText !== null) {
    replyMessages = [plannedWorkflowText];
  } else {
    const result = await configuredAgent.generateText(
      ctx,
      { threadId: conv.threadId },
      {
        ...workflowActionPlanReplyPromptArgs(
          promptArgs,
          workflowActionPlan,
          workflowRuntimeContext,
        ),
        ...(args.replyRunId
          ? {
              prepareStep: async () => {
                await assertCurrentReplyRun(ctx, args.replyRunId!);
                return {};
              },
            }
          : {}),
      },
      {
        storageOptions: { saveMessages: "none" },
        ...(groupedInput ? groupedReplyContext(groupedInput) : {}),
      },
    );
    replyMessages = splitAiReplyMessages(result.text);
  }

  if (activeBooking.enabled) {
    replyMessages = await applyBookingReplyGate(ctx, {
      conversationId: conv._id,
      generatedMessages: replyMessages,
      hadBookingBefore: bookingBeforeReply?.success === true,
    });
  }

  return { replyMessages, plannedMediaItems };
}
