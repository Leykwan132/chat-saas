import {
  getConversationVisibility,
  matchesConversationVisibility,
} from "./conversationVisibility";
import { inboxHandlingSummaryValidator } from "./inboxHandlingValidators";
import { listInboxSummaries } from "./inboxSummaryQueries";
import { v } from "convex/values";
import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { query, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { getAuthContext } from "./authUtils";

export async function getLinkedInboxConversationDocs(
  ctx: QueryCtx,
  orgId: string,
  userId?: string,
  agentId?: Id<"agents">,
) {
  const visibility = await getConversationVisibility(ctx);
  if (visibility.canRead === false)
    return {
      connectedChannelById: new Map(),
      conversations: [] as Doc<"conversations">[],
    };
  const isPersonal = !orgId || orgId === "personal";
  const channelRows = isPersonal
    ? await ctx.db
        .query("channels")
        .withIndex("by_connectedByUserId", (q) =>
          q.eq("connectedByUserId", userId ?? ""),
        )
        .collect()
    : await ctx.db
        .query("channels")
        .withIndex("by_orgId_and_service", (q) => q.eq("orgId", orgId))
        .collect();

  const connectedChannelById = new Map(
    channelRows
      .filter((c) => c.status === "connected")
      .map((c) => [c._id, c] as const),
  );

  if (connectedChannelById.size === 0) {
    return {
      connectedChannelById,
      conversations: [] as Doc<"conversations">[],
    };
  }

  // Conversations are scoped by (userId or orgId) + assignedAgentId so the
  // agent dimension is filtered at the DB level. When no agentId is provided,
  // fall back to the scope-only index. We then filter to conversations whose
  // channel is in the connected set above.
  let recent: Doc<"conversations">[];
  if (visibility.assignedUserId !== undefined) {
    recent = await ctx.db
      .query("conversations")
      .withIndex("by_orgId_and_assignedUserId_and_lastMessageAt", (q) =>
        q.eq("orgId", orgId).eq("assignedUserId", visibility.assignedUserId!),
      )
      .order("desc")
      .take(400);
    if (agentId !== undefined)
      recent = recent.filter(
        (conversation) => conversation.assignedAgentId === agentId,
      );
  } else if (isPersonal && agentId !== undefined) {
    recent = await ctx.db
      .query("conversations")
      .withIndex("by_userId_and_assignedAgentId_and_lastMessageAt", (q) =>
        q.eq("userId", userId ?? "").eq("assignedAgentId", agentId),
      )
      .order("desc")
      .take(400);
  } else if (isPersonal) {
    recent = await ctx.db
      .query("conversations")
      .withIndex("by_userId_and_lastMessageAt", (q) =>
        q.eq("userId", userId ?? ""),
      )
      .order("desc")
      .take(400);
  } else if (agentId !== undefined) {
    recent = await ctx.db
      .query("conversations")
      .withIndex("by_orgId_and_assignedAgentId_and_lastMessageAt", (q) =>
        q.eq("orgId", orgId).eq("assignedAgentId", agentId),
      )
      .order("desc")
      .take(400);
  } else {
    recent = await ctx.db
      .query("conversations")
      .withIndex("by_orgId_and_lastMessageAt", (q) => q.eq("orgId", orgId))
      .order("desc")
      .take(400);
  }

  const conversations = recent.filter(
    (c) =>
      c.service !== "playground" &&
      c.channelId !== undefined &&
      connectedChannelById.has(c.channelId),
  );

  const visible = [];
  for (const conversation of conversations) {
    if (matchesConversationVisibility(visibility, conversation))
      visible.push(conversation);
  }
  return { connectedChannelById, conversations: visible };
}

export const listLinkedForCurrentOrg = query({
  args: {
    agentId: v.optional(v.id("agents")),
  },
  handler: async (ctx, args) => {
    const { orgId, userId } = await getAuthContext(ctx);

    const { conversations } = await getLinkedInboxConversationDocs(
      ctx,
      orgId,
      userId,
      args.agentId,
    );
    if (conversations.length === 0) {
      return [];
    }

    const out = [];
    for (const c of conversations) {
      let tags: string[] = [];
      let leadTemperature: "Hot" | "Warm" | "Cold" | undefined = undefined;
      if (c.customerId !== undefined) {
        const cust = await ctx.db.get(c.customerId);
        if (cust !== null) {
          tags = cust.tags ?? [];
          leadTemperature = cust.leadTemperature;
        }
      }
      out.push({
        ...c,
        tags,
        leadTemperature,
      });
    }
    return out;
  },
});

export const listInboxSummariesForCurrentOrg = query({
  args: {
    agentId: v.optional(v.id("agents")),
    escalatedOnly: v.optional(v.boolean()),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(inboxHandlingSummaryValidator),
  handler: listInboxSummaries,
});

export const getTotalUnreadForAgent = query({
  args: {
    agentId: v.id("agents"),
  },
  handler: async (ctx, args) => {
    const visibility = await getConversationVisibility(ctx);
    if (visibility.canRead === false) return 0;
    const { orgId, userId } = visibility;

    const isPersonal = !orgId || orgId === "personal";
    const summaries = isPersonal
      ? await ctx.db
          .query("inboxConversationSummaries")
          .withIndex("by_userId_assignedAgentId_connected_lastMessageAt", (q) =>
            q
              .eq("userId", userId)
              .eq("assignedAgentId", args.agentId)
              .eq("isChannelConnected", true),
          )
          .collect()
      : await ctx.db
          .query("inboxConversationSummaries")
          .withIndex("by_orgId_assignedAgentId_connected_lastMessageAt", (q) =>
            q
              .eq("orgId", orgId)
              .eq("assignedAgentId", args.agentId)
              .eq("isChannelConnected", true),
          )
          .collect();
    let total = 0;
    for (const summary of summaries) {
      if (matchesConversationVisibility(visibility, summary))
        total += summary.unreadCount;
    }
    return total;
  },
});
