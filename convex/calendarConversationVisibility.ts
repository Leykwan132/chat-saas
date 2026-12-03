import type { Doc } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { canViewConversation } from "./conversationVisibility";

export async function visibleCalendarConversationFields(
  ctx: QueryCtx,
  event: Doc<"calendarEvents">,
): Promise<Doc<"calendarEvents">> {
  if (event.conversationId === undefined) return event;
  const conversation = await ctx.db.get(event.conversationId);
  if (conversation !== null && (await canViewConversation(ctx, conversation)))
    return event;
  const {
    conversationId,
    description,
    remarks,
    customFieldResponses,
    ...visible
  } = event;
  return visible;
}
