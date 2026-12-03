import { canViewConversation } from "../conversationVisibility";
import { v } from "convex/values";
import { internalQuery, query, type QueryCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { Permission } from "../../shared/permissions";
import { AppointmentBookingSessionStatus } from "../appointmentBookingSessionStatus";
import { permissionsForCurrentUser, resolveTeamForAgent } from "./access";
import { formatBookingDetailsResponse } from "./sessionStore";
import { serviceTimeZone } from "./fields";

const HISTORY_STATUSES = new Set<string>([
  AppointmentBookingSessionStatus.Booked,
  AppointmentBookingSessionStatus.Completed,
  AppointmentBookingSessionStatus.Cancelled,
  AppointmentBookingSessionStatus.NoShow,
]);

export async function loadCustomerBookings(
  ctx: QueryCtx,
  conversationId: Id<"conversations">,
) {
  const conversation = await ctx.db.get(conversationId);
  if (
    conversation === null ||
    conversation.customerId === undefined ||
    conversation.assignedAgentId === undefined
  ) {
    return [];
  }
  const agent = await ctx.db.get(conversation.assignedAgentId);
  if (agent === null) return [];
  const team = await resolveTeamForAgent(ctx, agent);
  const customerParticipants = await ctx.db
    .query("calendarEventParticipants")
    .withIndex("by_teamId_and_role_and_customerId_and_eventStartAt", (q) =>
      q
        .eq("teamId", team._id)
        .eq("role", "customer")
        .eq("customerId", conversation.customerId),
    )
    .order("desc")
    .take(50);

  const bookings = [];
  for (const customerParticipant of customerParticipants) {
    const event = await ctx.db.get(customerParticipant.eventId);
    if (event === null || event.appointmentServiceId === undefined) continue;
    const session = await ctx.db
      .query("appointmentBookingSessions")
      .withIndex("by_calendarEventId", (q) =>
        q.eq("calendarEventId", event._id),
      )
      .unique();
    if (session === null || !HISTORY_STATUSES.has(session.status)) continue;
    const service = await ctx.db.get(event.appointmentServiceId);
    if (service === null) continue;
    const participants = await ctx.db
      .query("calendarEventParticipants")
      .withIndex("by_eventId", (q) => q.eq("eventId", event._id))
      .take(20);
    const assigned = participants.find(
      (participant) => participant.role === "assigned",
    );
    const details = formatBookingDetailsResponse({
      session,
      service,
      event,
      timeZone: serviceTimeZone(service, team),
      assignedTo: assigned?.displayName ?? assigned?.email,
    });
    bookings.push({
      ...details,
      bookingReference: event._id,
      timeZone: event.timeZone,
      title: event.title,
      updatedAt: Math.max(event.updatedAt, session.updatedAt),
    });
  }
  return bookings;
}

export const listForConversation = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId);
    if (
      conversation === null ||
      !(await canViewConversation(ctx, conversation))
    )
      return [];
    const permissions = await permissionsForCurrentUser(ctx);
    if (!permissions.includes(Permission.CHATS_READ))
      throw new Error("Forbidden");
    return await loadCustomerBookings(ctx, args.conversationId);
  },
});

export const listCustomerBookings = internalQuery({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    return await loadCustomerBookings(ctx, args.conversationId);
  },
});
