import { canViewConversation } from "../conversationVisibility";
import { v } from "convex/values";
import { internalQuery, query, type QueryCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { getAuthContext } from "../authUtils";
import { Permission } from "../../shared/permissions";
import { permissionsForCurrentUser } from "./access";
import { serviceTimeZone } from "./fields";
import {
  activeSessionSnapshot,
  formatBookingDetailsResponse,
  getActiveSession,
  getExistingBookingSession,
} from "./sessionStore";
import { activeBatchSnapshot, getActiveBookingState } from "./batchStore";

async function loadActiveBookingDetailsForConversation(
  ctx: QueryCtx,
  conversationId: Id<"conversations">,
) {
  const session = await getExistingBookingSession(ctx, conversationId);
  if (
    session === undefined ||
    session.calendarEventId === undefined ||
    session.serviceId === undefined
  ) {
    return null;
  }

  const [event, service] = await Promise.all([
    ctx.db.get(session.calendarEventId),
    ctx.db.get(session.serviceId),
  ]);
  if (event === null || service === null || event.status === "cancelled") {
    return null;
  }

  const team = await ctx.db.get(event.teamId);
  const participants = await ctx.db
    .query("calendarEventParticipants")
    .withIndex("by_eventId", (q) => q.eq("eventId", event._id))
    .take(20);
  const assigned = participants.find((row) => row.role === "assigned");

  return formatBookingDetailsResponse({
    session,
    service,
    event,
    timeZone: serviceTimeZone(service, team ?? undefined),
    assignedTo: assigned?.displayName ?? assigned?.email,
  });
}

async function assertConversationBookingRead(
  ctx: QueryCtx,
  conversationId: Id<"conversations">,
) {
  const conv = await ctx.db.get(conversationId);
  if (conv === null || !(await canViewConversation(ctx, conv))) {
    return null;
  }
  const permissions = await permissionsForCurrentUser(ctx);
  if (!permissions.includes(Permission.CHATS_READ)) {
    throw new Error("Forbidden");
  }
  return conv;
}

export const listActiveBookingConversationIdsForCurrentOrg = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await getAuthContext(ctx);
    if (orgId === "personal" || !orgId) {
      return [];
    }
    const permissions = await permissionsForCurrentUser(ctx);
    if (!permissions.includes(Permission.CHATS_READ)) {
      throw new Error("Forbidden");
    }

    const summaries = await ctx.db
      .query("inboxConversationSummaries")
      .withIndex("by_orgId_and_isChannelConnected_and_lastMessageAt", (q) =>
        q.eq("orgId", orgId).eq("isChannelConnected", true),
      )
      .collect();
    const visible = await Promise.all(
      summaries
        .filter((summary) => summary.hasBooking)
        .map(async (summary) => {
          const conversation = await ctx.db.get(summary.conversationId);
          return conversation !== null &&
            (await canViewConversation(ctx, conversation))
            ? summary.conversationId
            : null;
        }),
    );
    return visible.filter((id) => id !== null);
  },
});

export const getCurrentBookingForConversation = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const conv = await assertConversationBookingRead(ctx, args.conversationId);
    if (conv === null) {
      return null;
    }
    return await loadActiveBookingDetailsForConversation(
      ctx,
      args.conversationId,
    );
  },
});

export const getActiveBookingSession = internalQuery({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const state = await getActiveBookingState(ctx, args.conversationId);
    if (state === undefined) {
      return {
        success: false,
        hasActiveSession: false,
        message: "No active booking session exists for this conversation.",
      };
    }
    return {
      success: true,
      hasActiveSession: true,
      ...(state.kind === "batch"
        ? activeBatchSnapshot(state.row)
        : {
            bookingKind: "single" as const,
            ...activeSessionSnapshot(state.row),
          }),
    };
  },
});

export const getCurrentBooking = internalQuery({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const session = await getActiveSession(ctx, args.conversationId);
    const booking = await loadActiveBookingDetailsForConversation(
      ctx,
      args.conversationId,
    );
    const activeSession =
      session === undefined ? null : activeSessionSnapshot(session);
    if (booking === null) {
      return {
        success: false,
        hasActiveSession: session !== undefined,
        activeSession,
        message: session
          ? `No completed booking yet. Active session status is ${session.status}.`
          : "No active booking session or completed booking found for this conversation.",
      };
    }

    return {
      success: true,
      hasActiveSession: session !== undefined,
      activeSession,
      ...booking,
    };
  },
});
