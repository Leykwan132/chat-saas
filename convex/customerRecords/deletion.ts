import {
  getConversationVisibility,
  matchesConversationVisibility,
} from "../conversationVisibility";
import { v } from "convex/values";
import { query } from "../_generated/server";
import { mutation } from "../triggers";
import type { Id } from "../_generated/dataModel";
import { getAuthContext } from "../authUtils";
import { resolveChannelOrgId } from "../authUtils";

export const countFilteredForCurrentOrg = query({
  args: {
    search: v.string(),
    selectedFilters: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const { orgId, userId } = await getAuthContext(ctx);
    const resolvedOrgId = resolveChannelOrgId(orgId, userId);

    const customers = await ctx.db
      .query("customers")
      .withIndex("by_orgId_and_lastSeenAt", (q) => q.eq("orgId", resolvedOrgId))
      .collect();

    const q = args.search.trim().toLowerCase();
    const activePlatforms = args.selectedFilters
      .filter((f) => f.startsWith("platform:"))
      .map((f) => f.slice(9));
    const activeTags = args.selectedFilters
      .filter((f) => f.startsWith("tag:"))
      .map((f) => f.slice(4));
    const activeLeads = args.selectedFilters
      .filter((f) => f.startsWith("lead:"))
      .map((f) => f.slice(5));

    const filtered = customers.filter((c) => {
      if (activePlatforms.length > 0) {
        if (!activePlatforms.includes(c.service)) return false;
      }
      if (activeTags.length > 0) {
        if (!c.tags || !c.tags.some((t) => activeTags.includes(t)))
          return false;
      }
      if (activeLeads.length > 0) {
        if (!c.leadTemperature || !activeLeads.includes(c.leadTemperature))
          return false;
      }
      if (!q) return true;
      const haystack = [c.name, c.email, c.phone, c.contactAddress]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    return filtered.length;
  },
});

export const deleteCustomer = mutation({
  args: { customerId: v.id("customers") },
  handler: async (ctx, args) => {
    const { orgId, userId } = await getAuthContext(ctx);
    const resolvedOrgId = resolveChannelOrgId(orgId, userId);
    const customer = await ctx.db.get(args.customerId);
    if (customer === null || customer.orgId !== resolvedOrgId) {
      throw new Error("Customer not found or access denied");
    }

    // 1. Delete linked conversations and their associated records
    const conversations = await ctx.db
      .query("conversations")
      .withIndex("by_customerId", (q) => q.eq("customerId", args.customerId))
      .collect();
    const visibility = await getConversationVisibility(ctx);
    if (
      conversations.some(
        (conversation) =>
          !matchesConversationVisibility(visibility, conversation),
      )
    ) {
      throw new Error("Conversation not found");
    }
    const conversationsByChannel = new Map<Id<"channels">, number>();

    for (const conv of conversations) {
      if (conv.channelId !== undefined) {
        conversationsByChannel.set(
          conv.channelId,
          (conversationsByChannel.get(conv.channelId) ?? 0) + 1,
        );
      }
      // 1a. Delete messages in this conversation
      const messages = await ctx.db
        .query("messages")
        .withIndex("by_conversationId_and_createdAt", (q) =>
          q.eq("conversationId", conv._id),
        )
        .collect();
      for (const msg of messages) {
        await ctx.db.delete(msg._id);
      }

      // 1b. Delete analytics facts
      const facts = await ctx.db
        .query("conversationAnalyticsFacts")
        .withIndex("by_conversationId", (q) => q.eq("conversationId", conv._id))
        .collect();
      for (const fact of facts) {
        await ctx.db.delete(fact._id);
      }

      // 1c. Delete topic assignments
      const topicAssignments = await ctx.db
        .query("conversationTopicAssignments")
        .withIndex("by_conversationId", (q) => q.eq("conversationId", conv._id))
        .collect();
      for (const assignment of topicAssignments) {
        await ctx.db.delete(assignment._id);
      }

      // 1d. Delete appointment booking sessions
      const bookingSessions = await ctx.db
        .query("appointmentBookingSessions")
        .withIndex("by_conversationId", (q) => q.eq("conversationId", conv._id))
        .collect();
      for (const session of bookingSessions) {
        await ctx.db.delete(session._id);
      }

      const bookingBatches = await ctx.db
        .query("appointmentBookingBatches")
        .withIndex("by_conversationId", (q) => q.eq("conversationId", conv._id))
        .collect();
      for (const batch of bookingBatches) {
        await ctx.db.delete(batch._id);
      }

      const updateBatches = await ctx.db
        .query("appointmentBookingUpdateBatches")
        .withIndex("by_conversationId", (q) => q.eq("conversationId", conv._id))
        .take(100);
      for (const batch of updateBatches) {
        await ctx.db.delete(batch._id);
      }

      // 1e. Delete conversation logs
      const logs = await ctx.db
        .query("conversationLogs")
        .withIndex("by_conversationId_and_performedAt", (q) =>
          q.eq("conversationId", conv._id),
        )
        .collect();
      for (const log of logs) {
        await ctx.db.delete(log._id);
      }

      // Finally, delete the conversation document
      await ctx.db.delete(conv._id);
    }

    for (const [channelId, deletedCount] of conversationsByChannel) {
      const channel = await ctx.db.get(channelId);
      if (channel === null) continue;
      if (channel.conversationCount < deletedCount) {
        throw new Error(
          "Channel conversation count is lower than its customer conversations",
        );
      }
      await ctx.db.patch(channelId, {
        conversationCount: channel.conversationCount - deletedCount,
      });
    }

    // 2. Delete customer document
    await ctx.db.delete(args.customerId);

    return { success: true };
  },
});
