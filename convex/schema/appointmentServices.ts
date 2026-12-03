import { defineTable } from "convex/server";
import { v } from "convex/values";
import { appointmentBookingSessionStatusValidator } from "../appointmentBookingSessionStatus";
import { appointmentBookingBatchStatusValidator } from "../appointmentBookingBatchStatus";
import {
  notificationBotIdValidator,
  telegramRecipientStatusValidator,
  telegramSubscriptionStatusValidator,
} from "../telegramNotifications/validators";
import {
  appointmentTimeSlotPolicyValidator,
  appointmentSalesStyleValidator,
  appointmentAssignmentStrategyValidator,
  appointmentCollectedValueValidator,
  appointmentServiceFieldValidator,
  appointmentBookingSlotValidator,
} from "./validators";

export const appointmentServicesSchemaTables = {
  appointmentServices: defineTable({
    agentId: v.id("agents"),
    name: v.string(),
    description: v.optional(v.string()),
    locationMode: v.optional(
      v.union(
        v.literal("remote"),
        v.literal("video_call"),
        v.literal("in_person"),
      ),
    ),
    location: v.optional(v.string()),
    isActive: v.boolean(),
    archivedAt: v.optional(v.number()),
    sortOrder: v.number(),
    durationMinutes: v.number(),
    bufferMinutes: v.optional(v.number()),
    timeZone: v.optional(v.string()),
    fields: v.array(appointmentServiceFieldValidator),
    timeSlotPolicy: appointmentTimeSlotPolicyValidator,
    preferredTimeMinutes: v.optional(v.array(v.number())),
    salesStyle: appointmentSalesStyleValidator,
    assignmentStrategy: appointmentAssignmentStrategyValidator,
    specificWorkosUserId: v.optional(v.string()),
    assignedWorkosUserIds: v.optional(v.array(v.string())),
    autoAssignNewMembers: v.optional(v.boolean()),
    lastAssignedWorkosUserId: v.optional(v.string()),
    lastAssignedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_agentId_and_sortOrder", ["agentId", "sortOrder"])
    .index("by_agentId_and_isActive", ["agentId", "isActive"]),
  appointmentBookingSessions: defineTable({
    conversationId: v.optional(v.id("conversations")),
    customerId: v.optional(v.id("customers")),
    agentId: v.id("agents"),
    serviceId: v.optional(v.id("appointmentServices")),
    status: appointmentBookingSessionStatusValidator,
    collectedFields: v.record(v.string(), appointmentCollectedValueValidator),
    proposedSlots: v.optional(v.array(appointmentBookingSlotValidator)),
    selectedSlot: v.optional(appointmentBookingSlotValidator),
    customerConfirmationMessageId: v.optional(v.id("messages")),
    calendarEventId: v.optional(v.id("calendarEvents")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_conversationId", ["conversationId"])
    .index("by_calendarEventId", ["calendarEventId"])
    .index("by_agentId_and_updatedAt", ["agentId", "updatedAt"]),
  appointmentBookingBatches: defineTable({
    conversationId: v.id("conversations"),
    agentId: v.id("agents"),
    serviceId: v.optional(v.id("appointmentServices")),
    status: appointmentBookingBatchStatusValidator,
    collectedFields: v.record(v.string(), appointmentCollectedValueValidator),
    requestedSlots: v.array(appointmentBookingSlotValidator),
    customerConfirmationMessageId: v.optional(v.id("messages")),
    calendarEventIds: v.optional(v.array(v.id("calendarEvents"))),
    sessionIds: v.optional(v.array(v.id("appointmentBookingSessions"))),
    failedCalendarEventIds: v.optional(v.array(v.id("calendarEvents"))),
    failureMessage: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_conversationId", ["conversationId"])
    .index("by_agentId_and_updatedAt", ["agentId", "updatedAt"]),
  appointmentBookingUpdateBatches: defineTable({
    conversationId: v.id("conversations"),
    agentId: v.id("agents"),
    status: v.union(
      v.literal("prepared"),
      v.literal("updated"),
      v.literal("restored"),
      v.literal("failed"),
    ),
    items: v.array(
      v.object({
        calendarEventId: v.id("calendarEvents"),
        sessionId: v.id("appointmentBookingSessions"),
        originalStartAt: v.number(),
        originalEndAt: v.number(),
        slot: appointmentBookingSlotValidator,
        connectionId: v.optional(v.id("googleCalendarConnections")),
      }),
    ),
    failedCalendarEventIds: v.optional(v.array(v.id("calendarEvents"))),
    failureMessage: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_conversationId", ["conversationId"])
    .index("by_agentId_and_updatedAt", ["agentId", "updatedAt"]),
  telegramNotificationRecipients: defineTable({
    phoneDigits: v.string(),
    status: telegramRecipientStatusValidator,
    notificationBot: v.optional(notificationBotIdValidator),
    verificationTokenHash: v.optional(v.string()),
    verificationChatId: v.optional(v.string()),
    telegramChatId: v.optional(v.string()),
    telegramUserId: v.optional(v.string()),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    verifiedAt: v.optional(v.number()),
    nextTelegramMessageAt: v.optional(v.number()),
    nextTelegramMessageAvailableAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_phoneDigits", ["phoneDigits"])
    .index("by_verificationTokenHash", ["verificationTokenHash"])
    .index("by_verificationChatId_and_updatedAt", [
      "verificationChatId",
      "updatedAt",
    ])
    .index("by_telegramChatId", ["telegramChatId"])
    .index("by_telegramUserId", ["telegramUserId"]),
  agentTelegramNotificationSubscriptions: defineTable({
    agentId: v.id("agents"),
    recipientId: v.id("telegramNotificationRecipients"),
    status: telegramSubscriptionStatusValidator,
    lastTestSentAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_agentId", ["agentId"])
    .index("by_agentId_and_status", ["agentId", "status"])
    .index("by_agentId_and_recipientId", ["agentId", "recipientId"])
    .index("by_recipientId", ["recipientId"]),
  quickReplies: defineTable({
    teamId: v.id("teams"),
    title: v.string(),
    text: v.string(),
    r2Key: v.optional(v.string()),
    r2Keys: v.optional(v.array(v.string())),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_teamId", ["teamId"]),
};
