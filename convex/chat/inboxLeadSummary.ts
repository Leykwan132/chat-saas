"use node";

import { v } from "convex/values";
import { action, internalAction } from "../_generated/server";
import { captureAIGeneration } from "../posthog";
import { internal } from "../_generated/api";
import { assertConversationVisibleForAction } from "../conversationVisibility";
import { getAuthContext } from "../authUtils";
import { generateText } from "ai";
import { resolveLanguageModel } from "../llm/languageModel";
import { AI_GENERATION_MAX_RETRIES } from "../llm/retryPolicy";
import { checkAiFeature } from "../plans";
import { buildSummaryTranscript } from "./inboxEscalationDelivery";
import { resolveConversationModelId } from "./inboxEscalationDelivery";
import { parseLeadTemperature } from "./inboxEscalationDelivery";

export const internalLabelLeadOnSync = internalAction({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const conv = await ctx.runQuery(
      internal.chat.inbox.internalGetConversation,
      {
        conversationId: args.conversationId,
      },
    );
    if (
      conv === null ||
      conv.syncLeadLabeledAt !== undefined ||
      !conv.customerId
    ) {
      return;
    }

    const stripeInfo = await ctx.runQuery(internal.plans.getTeamStripePlan, {
      workosOrgId: conv.orgId,
      userId: conv.assignedUserId ?? undefined,
    });
    if (!checkAiFeature(stripeInfo.plan, "sync_lead_labeling")) {
      return;
    }

    const messages = await ctx.runQuery(
      internal.chat.inbox.internalGetMessagesForSummary,
      { conversationId: args.conversationId },
    );
    if (messages.length === 0) {
      return;
    }

    const modelId = await resolveConversationModelId(ctx, conv);
    const transcript = buildSummaryTranscript(messages);
    const systemPrompt = `You classify sales leads from chat transcripts between a customer and a business agent.
Classify the lead temperature as one of: "hot", "warm", or "cold".
- Hot: Customer shows strong buying intent — asking about pricing, requesting a demo, ready to purchase, comparing specific options, asking about availability/delivery, or has already made a purchase.
- Warm: Customer is interested but still exploring — asking general questions, requesting information, showing curiosity but not yet committed.
- Cold: Customer is disengaged, unresponsive, just browsing, filing a complaint with no purchase intent, or conversation is a dead-end support ticket.

You MUST respond with ONLY a JSON object in this exact format, no other text:
{"leadTemperature": "hot" or "warm" or "cold"}`;
    const prompt = `Classify the lead temperature for this chat transcript. Respond with ONLY a JSON object:\n\n${transcript}`;

    try {
      const leadLabelStart = Date.now();
      const resolvedModel = resolveLanguageModel(modelId);
      const { text, usage: leadUsage } = await generateText({
        model: resolvedModel.languageModel,
        prompt,
        system: systemPrompt,
        maxRetries: AI_GENERATION_MAX_RETRIES,
      });
      await captureAIGeneration({
        distinctId: conv.assignedUserId ?? "anonymous",
        traceId: args.conversationId,
        spanName: "lead_temperature_classification",
        model: modelId,
        provider: resolvedModel.provider,
        inputTokens: leadUsage.inputTokens,
        outputTokens: leadUsage.outputTokens,
        latencySeconds: (Date.now() - leadLabelStart) / 1000,
      });
      const leadTemperature = parseLeadTemperature(text.trim());
      if (!leadTemperature) {
        console.error("Sync lead labeling returned no temperature", {
          conversationId: args.conversationId,
        });
        return;
      }

      const temperatureMap = {
        hot: "Hot",
        warm: "Warm",
        cold: "Cold",
      } as const;
      await ctx.runMutation(internal.customers.internalSetLeadTemperature, {
        customerId: conv.customerId,
        temperature: temperatureMap[leadTemperature],
      });
      await ctx.runMutation(internal.chat.inbox.internalMarkSyncLeadLabeled, {
        conversationId: args.conversationId,
      });
    } catch (error) {
      console.error("Failed to label lead during conversation sync:", error);
    }
  },
});

export const generateThreadSummary = action({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args): Promise<{ summary: string }> => {
    await assertConversationVisibleForAction(ctx, args.conversationId);
    const { orgId } = await getAuthContext(ctx);
    const conv = await ctx.runQuery(
      internal.chat.inbox.internalGetConversation,
      {
        conversationId: args.conversationId,
      },
    );
    if (conv === null || conv.orgId !== orgId) {
      throw new Error("Conversation not found");
    }

    const messages = await ctx.runQuery(
      internal.chat.inbox.internalGetMessagesForSummary,
      { conversationId: args.conversationId },
    );
    if (messages.length === 0) {
      throw new Error("Not enough messages to generate a summary.");
    }

    const stripeInfo = await ctx.runQuery(internal.plans.getTeamStripePlan, {
      workosOrgId: conv.orgId,
      userId: conv.assignedUserId ?? undefined,
    });
    if (!checkAiFeature(stripeInfo.plan, "thread_summary")) {
      throw new Error("Thread summary is not available on your plan.");
    }

    const modelId = await resolveConversationModelId(ctx, conv);
    const transcript = buildSummaryTranscript(messages);

    const systemPrompt = `You are a helpful assistant that summarizes chat transcripts between a customer and a business agent.
Generate a very simple, clear, and easy-to-understand summary of precisely 3-4 lines.
Keep it short, sweet, and focused specifically on the customer and their status. Use plain English, avoid formal business speak or jargon, and explain:
- The customer's primary inquiry, need, or concern (what they are looking for or trying to resolve).
- The current status, sentiment, or next steps from the customer's perspective (e.g. they are waiting for a support response, frustrated with pricing, happy after a successful purchase, ready to book a demo).
Make it highly customer-centric and readable at a single glance.`;
    const prompt = `Please summarize the following chat transcript:\n\n${transcript}`;

    try {
      const summaryStart = Date.now();
      const resolvedModel = resolveLanguageModel(modelId);
      const { text, usage: summaryUsage } = await generateText({
        model: resolvedModel.languageModel,
        prompt,
        system: systemPrompt,
        maxRetries: AI_GENERATION_MAX_RETRIES,
      });
      await captureAIGeneration({
        distinctId: conv.assignedUserId ?? "anonymous",
        traceId: args.conversationId,
        spanName: "thread_summary_generation",
        model: modelId,
        provider: resolvedModel.provider,
        inputTokens: summaryUsage.inputTokens,
        outputTokens: summaryUsage.outputTokens,
        latencySeconds: (Date.now() - summaryStart) / 1000,
      });
      const summary = text.trim();
      if (!summary) {
        throw new Error("Could not generate a summary from this conversation.");
      }

      return { summary };
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      console.error("Failed to generate thread summary:", error);
      throw new Error("Failed to generate summary. Please try again.", {
        cause: error,
      });
    }
  },
});
