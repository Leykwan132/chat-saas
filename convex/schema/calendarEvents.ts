import { defineTable } from "convex/server";
import { v } from "convex/values";
import {
  googleCalendarExternalEventFields,
  googleCalendarTables,
} from "../googleCalendar/schema";
import { GOOGLE_CALENDAR_EXTERNAL_EVENT_INDEX } from "../googleCalendar/constants";
import { appointmentCollectedValueValidator } from "./validators";

export const calendarEventsSchemaTables = {
  calendarEvents: defineTable({
    teamId: v.id("teams"),
    title: v.string(),
    description: v.optional(v.string()),
    location: v.optional(v.string()),
    link: v.optional(v.string()),
    startAt: v.number(),
    endAt: v.number(),
    timeZone: v.string(),
    allDay: v.optional(v.boolean()),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    status: v.union(
      v.literal("confirmed"),
      v.literal("tentative"),
      v.literal("cancelled"),
    ),
    createdBy: v.id("users"),
    updatedBy: v.optional(v.id("users")),
    externalProvider: v.optional(v.literal("google")),
    externalCalendarId: v.optional(v.string()),
    externalEventId: v.optional(v.string()),
    externalICalUID: v.optional(v.string()),
    externalEtag: v.optional(v.string()),
    externalHtmlLink: v.optional(v.string()),
    externalUpdatedAt: v.optional(v.number()),
    ...googleCalendarExternalEventFields,
    agentId: v.optional(v.id("agents")),
    conversationId: v.optional(v.id("conversations")),
    appointmentServiceId: v.optional(v.id("appointmentServices")),
    bookingSource: v.optional(v.union(v.literal("manual"), v.literal("ai"))),
    customFieldResponses: v.optional(
      v.record(v.string(), appointmentCollectedValueValidator),
    ),
    remarks: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_teamId_and_startAt", ["teamId", "startAt"])
    .index("by_agentId_and_startAt", ["agentId", "startAt"])
    .index("by_agentId_and_bookingSource_and_startAt", [
      "agentId",
      "bookingSource",
      "startAt",
    ])
    .index("by_agentId_and_bookingSource_and_createdAt", [
      "agentId",
      "bookingSource",
      "createdAt",
    ])
    .index("by_teamId_and_externalProvider_and_externalEventId", [
      "teamId",
      "externalProvider",
      "externalEventId",
    ])
    .index(GOOGLE_CALENDAR_EXTERNAL_EVENT_INDEX, [
      "teamId",
      "externalOwnerUserId",
      "externalCalendarId",
      "externalEventId",
      "externalOriginalStartAt",
    ])
    .index("by_externalOwnerUserId_and_externalOrigin", [
      "externalOwnerUserId",
      "externalOrigin",
    ]),
  ...googleCalendarTables,
  calendarEventParticipants: defineTable({
    eventId: v.id("calendarEvents"),
    teamId: v.id("teams"),
    participantType: v.union(v.literal("teamUser"), v.literal("customer")),
    role: v.union(
      v.literal("assigned"),
      v.literal("customer"),
      v.literal("attendee"),
    ),
    userId: v.optional(v.id("users")),
    customerId: v.optional(v.id("customers")),
    email: v.string(),
    displayName: v.optional(v.string()),
    eventStartAt: v.number(),
    eventEndAt: v.optional(v.number()),
    availabilityIndexedAt: v.optional(v.number()),
    responseStatus: v.optional(
      v.union(
        v.literal("needsAction"),
        v.literal("declined"),
        v.literal("tentative"),
        v.literal("accepted"),
      ),
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_eventId", ["eventId"])
    .index("by_teamId_and_userId_and_eventStartAt", [
      "teamId",
      "userId",
      "eventStartAt",
    ])
    .index("by_teamId_and_customerId_and_eventStartAt", [
      "teamId",
      "customerId",
      "eventStartAt",
    ])
    .index("by_teamId_and_role_and_userId_and_eventStartAt", [
      "teamId",
      "role",
      "userId",
      "eventStartAt",
    ])
    .index("by_teamId_and_role_and_userId_and_eventEndAt", [
      "teamId",
      "role",
      "userId",
      "eventEndAt",
    ])
    .index("by_teamId_and_role_and_userId_and_availabilityIndexedAt", [
      "teamId",
      "role",
      "userId",
      "availabilityIndexedAt",
    ])
    .index("by_teamId_and_role_and_customerId_and_eventStartAt", [
      "teamId",
      "role",
      "customerId",
      "eventStartAt",
    ]),
  calendarAvailabilityIntervals: defineTable({
    participantId: v.id("calendarEventParticipants"),
    eventId: v.id("calendarEvents"),
    teamId: v.id("teams"),
    userId: v.id("users"),
    bucketKind: v.union(
      v.literal("day"),
      v.literal("month"),
      v.literal("long"),
    ),
    bucketKey: v.string(),
    startAt: v.number(),
    endAt: v.number(),
    externalOwnerUserId: v.optional(v.id("users")),
    createdAt: v.number(),
  })
    .index("by_participantId", ["participantId"])
    .index("by_teamId_and_userId_and_bucketKind_and_bucketKey_and_startAt", [
      "teamId",
      "userId",
      "bucketKind",
      "bucketKey",
      "startAt",
    ])
    .index("by_teamId_and_userId_and_bucketKind_and_bucketKey_and_endAt", [
      "teamId",
      "userId",
      "bucketKind",
      "bucketKey",
      "endAt",
    ]),
  calendarAvailabilityRevisions: defineTable({
    teamId: v.id("teams"),
    revision: v.number(),
    updatedAt: v.number(),
  }).index("by_teamId", ["teamId"]),
};
