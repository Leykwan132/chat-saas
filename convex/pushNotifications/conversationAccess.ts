import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

export async function canDeliverConversationNotification(
  ctx: QueryCtx,
  device: Doc<"pushDevices">,
  subscription: Doc<"pushAgentSubscriptions">,
  eventKey: string,
) {
  const organization = await ctx.db
    .query("whiteLabelPartnerOrganizations")
    .withIndex("by_teamId", (q) => q.eq("teamId", subscription.teamId))
    .unique();
  if (!organization?.memberAssignedChatsOnly) return true;
  const member = await ctx.db
    .query("teamMemberships")
    .withIndex("by_userId_and_teamId", (q) =>
      q.eq("userId", device.userId).eq("teamId", subscription.teamId),
    )
    .unique();
  if (!member) return false;
  if (member.role === "admin" || member.role === "owner") return true;
  const [kind, resourceId] = eventKey.split(":");
  if (kind === "test") return true;
  if (!resourceId) return false;
  let conversationId =
    kind === "escalation"
      ? ctx.db.normalizeId("conversations", resourceId)
      : null;
  if (kind === "booking") {
    const appointmentId = ctx.db.normalizeId("calendarEvents", resourceId);
    const appointment = appointmentId ? await ctx.db.get(appointmentId) : null;
    if (!appointment || appointment.teamId !== subscription.teamId)
      return false;
    if (appointment.conversationId === undefined) return true;
    conversationId = appointment.conversationId;
  }
  if (conversationId === null) return false;
  const [conversation, user, team] = await Promise.all([
    ctx.db.get(conversationId),
    ctx.db.get(device.userId),
    ctx.db.get(subscription.teamId),
  ]);
  return (
    conversation !== null &&
    user !== null &&
    team !== null &&
    conversation.orgId === team.workosOrgId &&
    conversation.assignedUserId === user.workosUserId
  );
}
