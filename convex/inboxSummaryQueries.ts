import type { PaginationOptions } from "convex/server";
import type { QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { getConversationVisibility } from "./conversationVisibility";
import { filter } from "convex-helpers/server/filter";
import { isInboxSummaryVisible, type InboxVisibility } from "./inboxVisibility";
import { escalatedInboxQuery } from "./inboxEscalationQuery";
import { withInboxHandling } from "./inboxHandling";

type Args = {
  agentId?: Id<"agents">;
  escalatedOnly?: boolean;
  paginationOpts: PaginationOptions;
};
async function paginateInboxSummaries(
  ctx: QueryCtx,
  args: Args,
  visibility: InboxVisibility,
) {
  const { orgId, userId, assignedUserId } = visibility;
  if (visibility.canRead === false)
    return { page: [], isDone: true, continueCursor: "" };
  if (assignedUserId !== undefined) {
    const summaries = ctx.db
      .query("inboxConversationSummaries")
      .withIndex("by_orgId_and_assignedUserId_and_lastMessageAt", (q) =>
        q.eq("orgId", orgId).eq("assignedUserId", assignedUserId),
      )
      .order("desc");
    return await filter(
      summaries,
      async (summary) =>
        summary.isChannelConnected &&
        (args.agentId === undefined ||
          summary.assignedAgentId === args.agentId) &&
        (!args.escalatedOnly || summary.status === "requires_user_input") &&
        (await isInboxSummaryVisible(ctx, summary, visibility)),
    ).paginate(args.paginationOpts);
  }
  if (args.escalatedOnly) {
    return await escalatedInboxQuery(ctx, orgId, userId, args.agentId)
      .order("desc")
      .paginate(args.paginationOpts);
  }
  const isPersonal = !orgId || orgId === "personal";
  if (isPersonal && args.agentId !== undefined) {
    return await ctx.db
      .query("inboxConversationSummaries")
      .withIndex("by_userId_assignedAgentId_connected_lastMessageAt", (q) =>
        q
          .eq("userId", userId)
          .eq("assignedAgentId", args.agentId)
          .eq("isChannelConnected", true),
      )
      .order("desc")
      .paginate(args.paginationOpts);
  }
  if (isPersonal) {
    return await ctx.db
      .query("inboxConversationSummaries")
      .withIndex("by_userId_and_isChannelConnected_and_lastMessageAt", (q) =>
        q.eq("userId", userId).eq("isChannelConnected", true),
      )
      .order("desc")
      .paginate(args.paginationOpts);
  }
  if (args.agentId !== undefined) {
    return await ctx.db
      .query("inboxConversationSummaries")
      .withIndex("by_orgId_assignedAgentId_connected_lastMessageAt", (q) =>
        q
          .eq("orgId", orgId)
          .eq("assignedAgentId", args.agentId)
          .eq("isChannelConnected", true),
      )
      .order("desc")
      .paginate(args.paginationOpts);
  }
  return await ctx.db
    .query("inboxConversationSummaries")
    .withIndex("by_orgId_and_isChannelConnected_and_lastMessageAt", (q) =>
      q.eq("orgId", orgId).eq("isChannelConnected", true),
    )
    .order("desc")
    .paginate(args.paginationOpts);
}

export async function listInboxSummaries(ctx: QueryCtx, args: Args) {
  const visibility = await getConversationVisibility(ctx);
  const result = await paginateInboxSummaries(ctx, args, visibility);
  return {
    ...result,
    page: await Promise.all(
      result.page.map((summary) => withInboxHandling(ctx, summary)),
    ),
  };
}
