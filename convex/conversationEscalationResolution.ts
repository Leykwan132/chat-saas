import { canViewConversation } from "./conversationVisibility";
import { v } from "convex/values";

import { mutation } from "./triggers";
import { getAuthContext } from "./authUtils";
import { logConversationEvent } from "./conversationLogs";
import { markConversationAnalyticsDirty } from "./analyticsDirtyRequest";

export const resolveEscalation = mutation({
  args: {
    conversationId: v.id("conversations"),
  },
  handler: async (ctx, args) => {
    await getAuthContext(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (conv === null || !(await canViewConversation(ctx, conv))) {
      throw new Error("Conversation not found");
    }

    if (conv.status !== "requires_user_input" && !conv.escalation) {
      return;
    }

    await ctx.db.patch(args.conversationId, {
      status: "open",
      escalation: undefined,
      updatedAt: Date.now(),
    });
    await logConversationEvent(ctx, {
      conversationId: args.conversationId,
      action: "escalation_resolved",
    });
    await markConversationAnalyticsDirty(ctx, {
      conversationId: args.conversationId,
    });
  },
});
