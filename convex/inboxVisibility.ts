import type { Doc } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";

export type InboxVisibility = {
  orgId: string;
  userId: string;
  assignedUserId?: string;
  canRead?: boolean;
};

export async function isInboxSummaryVisible(
  ctx: QueryCtx,
  summary: Doc<"inboxConversationSummaries">,
  visibility: InboxVisibility,
) {
  if (visibility.canRead === false) return false;
  if (visibility.assignedUserId === undefined) return true;
  const conversation = await ctx.db.get(summary.conversationId);
  return (
    conversation !== null &&
    conversation.orgId === visibility.orgId &&
    conversation.assignedUserId === visibility.assignedUserId
  );
}

export function assignedInboxCountScope(orgId: string, assignedUserId: string) {
  return ["org", orgId, "assigned", assignedUserId];
}
