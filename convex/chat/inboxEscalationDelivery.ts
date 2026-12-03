"use node";

import { v } from "convex/values";
import { internalAction } from "../_generated/server";
import type { ActionCtx } from "../_generated/server";
import { internal } from "../_generated/api";
import { DEFAULT_OPENROUTER_MODEL } from "../llm/modelPricing";
import type { Doc } from "../_generated/dataModel";
import type { ReplyPersistResult } from "./inboxDeliveryHelpers";
import { enqueueMetaMarkSeenIfRead } from "./inboxDeliveryHelpers";

export const internalSendEscalationMessage = internalAction({
  args: {
    conversationId: v.id("conversations"),
    content: v.string(),
    llmModel: v.optional(v.string()),
    creditsCharged: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<{ ok: boolean; error?: string }> => {
    const sendResult = await ctx.runAction(
      internal.chat.inboxActions.internalSendAiReply,
      {
        conversationId: args.conversationId,
        content: args.content,
        mediaUrls: [],
        allowHumanAgentTag: false,
      },
    );

    if (!sendResult.ok) {
      console.error(
        "Failed to send escalation message to channel:",
        sendResult.error,
      );
      return {
        ok: false,
        error: sendResult.error ?? "Could not send escalation message",
      };
    }

    const conv = await ctx.runQuery(
      internal.chat.inbox.internalGetConversation,
      {
        conversationId: args.conversationId,
      },
    );
    if (!conv) return { ok: false, error: "Conversation not found" };

    const persistResult: ReplyPersistResult | null = await ctx.runMutation(
      internal.chat.inbox.internalPersistAiReply,
      {
        conversationId: args.conversationId,
        threadId: conv.threadId,
        content: args.content,
        externalId: sendResult.textExternalId,
        llmModel: args.llmModel ?? "escalation",
        creditsCharged: args.creditsCharged ?? 0,
      },
    );
    await enqueueMetaMarkSeenIfRead(ctx, args.conversationId, persistResult);
    if (persistResult === null) {
      return { ok: false, error: "Could not record escalation message" };
    }
    return { ok: true };
  },
});

export function buildSummaryTranscript(messages: Doc<"messages">[]): string {
  return messages
    .map((m) => {
      const sender =
        m.direction === "incoming"
          ? "Customer"
          : m.authorUserId
            ? "Agent (User)"
            : "Agent (AI)";
      return `${sender}: ${m.content}`;
    })
    .join("\n");
}

export async function resolveConversationModelId(
  ctx: ActionCtx,
  conv: Doc<"conversations">,
): Promise<string> {
  if (!conv.assignedAgentId) {
    return DEFAULT_OPENROUTER_MODEL;
  }
  const agent = await ctx.runQuery(internal.agents.internalGet, {
    agentId: conv.assignedAgentId,
  });
  return agent?.model ?? DEFAULT_OPENROUTER_MODEL;
}

export function parseLeadTemperature(
  raw: string,
): "hot" | "warm" | "cold" | undefined {
  const jsonStr = raw.startsWith("{")
    ? raw
    : raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  try {
    const parsed = JSON.parse(jsonStr) as { leadTemperature?: string };
    const temp = (parsed.leadTemperature ?? "").toLowerCase();
    if (temp === "hot" || temp === "warm" || temp === "cold") {
      return temp;
    }
  } catch {
    // Fall through.
  }
  return undefined;
}
