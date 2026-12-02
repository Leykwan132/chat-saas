import { loadGroupedReplyInput } from "./inboundReplyInput";
import { protectGroupedReplyTools } from "./inboundReplyToolGuards";

import { internal } from "../_generated/api";

import { buildAgent } from "./threads";

import { checkAiFeature } from "../plans";

import { escalateKeywordMatch } from "./keywordEscalationPreflight";

import type { ActionCtx } from "../_generated/server";
import type { InboxReplyWorkerArgs } from "./inboxReplyWorkerArgs";

export async function prepareInboxReply(
  ctx: ActionCtx,
  args: InboxReplyWorkerArgs,
) {
  if (
    args.replyRunId &&
    !(await ctx.runMutation(internal.inboundReplyRuns.claimGeneration, {
      runId: args.replyRunId,
    }))
  )
    return;
  if (!args.promptMessageId && !args.promptContent) {
    throw new Error("Either promptMessageId or promptContent must be provided");
  }
  const conv = await ctx.runQuery(internal.chat.inbox.internalGetConversation, {
    conversationId: args.conversationId,
  });
  if (
    conv === null ||
    conv.status === "closed" ||
    !conv.assignToAiAgent ||
    !conv.assignedAgentId
  ) {
    console.info("[inbox] ai reply worker skipped: conversation gate", {
      conversationId: args.conversationId,
      found: conv !== null,
      status: conv?.status,
      assignToAiAgent: conv?.assignToAiAgent,
      hasAssignee: conv?.assignedAgentId !== undefined,
    });
    return;
  }
  if (
    !(await ctx.runQuery(internal.teamDeletion.access.canProcess, {
      orgId: conv.orgId,
    }))
  ) {
    console.info("[inbox] ai reply worker skipped: workspace inactive", {
      conversationId: conv._id,
      orgId: conv.orgId,
    });
    return;
  }
  if (
    !(await ctx.runQuery(internal.leadRouting.audience.canReplyToConversation, {
      conversationId: conv._id,
    }))
  )
    return;
  if (
    args.promptMessageId !== undefined &&
    args.sourceMessageUpdatedAt !== undefined &&
    !(await ctx.runQuery(internal.chat.inbox.internalIsInboundMessageCurrent, {
      conversationId: args.conversationId,
      agentMessageId: args.promptMessageId,
      sourceMessageUpdatedAt: args.sourceMessageUpdatedAt,
    }))
  ) {
    console.info("[inbox] ai reply worker skipped: stale prompt", {
      conversationId: conv._id,
      promptMessageId: args.promptMessageId,
    });
    return;
  }

  if (
    await escalateKeywordMatch(ctx, {
      conversationId: conv._id,
      promptMessageId: args.promptMessageId,
    })
  )
    return;

  const agent = await ctx.runQuery(internal.agents.internalGet, {
    agentId: conv.assignedAgentId,
  });
  if (!agent) {
    console.info("[inbox] ai reply worker skipped: agent not found", {
      conversationId: conv._id,
      assignedAgentId: conv.assignedAgentId,
    });
    return;
  }

  const groupedInput = args.replyRunId
    ? await loadGroupedReplyInput(
        ctx,
        args.replyRunId,
        conv.threadId,
        agent.instructionsUpdatedAt,
      )
    : null;
  if (args.replyRunId && !groupedInput) return;
  const promptArgs = groupedInput
    ? {
        ...args,
        groupMessages: groupedInput.messages,
        workflowDecisionState: groupedInput.decisionState,
      }
    : args;

  const stripeInfo = await ctx.runQuery(internal.plans.getTeamStripePlan, {
    workosOrgId: agent.orgId,
    userId: agent.userId,
  });

  if (
    conv.service !== "web" &&
    conv.service !== "avatar" &&
    !checkAiFeature(stripeInfo.plan, "auto_reply")
  ) {
    console.warn(
      "AI reply skipped: auto-reply feature disabled for plan tier",
      {
        billingUserId: agent.userId,
        plan: stripeInfo.plan,
      },
    );
    return;
  }

  const creditCheck = await ctx.runQuery(
    internal.credits.internalCheckCredits,
    {
      workosUserId: agent.userId,
      modelId: agent.model,
      agentId: agent._id,
    },
  );
  if (!creditCheck.ok) {
    console.error(
      "AI reply skipped: insufficient credits or unavailable model",
      {
        conversationId: args.conversationId,
        reason: creditCheck.reason,
        billingUserId: agent.userId,
      },
    );
    return;
  }

  const activeBooking = await ctx.runQuery(
    internal.appointmentBooking.services.listActiveServices,
    {
      agentId: conv.assignedAgentId,
    },
  );
  await ctx.runMutation(
    internal.workflowMigrations.ensureLegacyHumanEscalationForAgent,
    {
      agentId: conv.assignedAgentId,
    },
  );
  const workflowRuntimeContext = await ctx.runQuery(
    internal.workflowRuntimeContext.loadForAgent,
    {
      agentId: conv.assignedAgentId,
    },
  );
  const configuredAgent = buildAgent(
    agent,
    conv.assignedAgentId,
    false,
    conv._id,
    activeBooking.services,
    workflowRuntimeContext,
    groupedInput?.sourcePromptMessageId ?? args.promptMessageId,
    false,
  );
  if (args.replyRunId)
    configuredAgent.options.tools = protectGroupedReplyTools(
      ctx,
      args.replyRunId,
      configuredAgent.options.tools,
    );
  const bookingBeforeReply = activeBooking.enabled
    ? await ctx.runQuery(
        internal.appointmentBooking.currentBooking.getCurrentBooking,
        {
          conversationId: conv._id,
        },
      )
    : undefined;

  return {
    conv,
    agent,
    groupedInput,
    promptArgs,
    activeBooking,
    workflowRuntimeContext,
    configuredAgent,
    bookingBeforeReply,
  };
}

export type PreparedInboxReply = NonNullable<
  Awaited<ReturnType<typeof prepareInboxReply>>
>;
