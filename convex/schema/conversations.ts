import { defineTable } from "convex/server";
import { v } from "convex/values";
import {
  whatsappReferralEntryValidator,
  whatsappFreeMessagingWindowValidator,
} from "../whatsappReferral";
import {
  customerSentimentValidator,
  serviceValidator,
  conversationServiceValidator,
} from "./validators";

export const conversationsSchemaTables = {
  conversations: defineTable({
    playgroundReplyJobId: v.optional(v.id("_scheduled_functions")),
    playgroundReplyMessageId: v.optional(v.string()),
    playgroundReplyFirstMessageId: v.optional(v.string()),
    manualAiResumeAt: v.optional(v.number()),
    manualAiResumeStartedAt: v.optional(v.number()),
    manualAiResumeRevision: v.optional(v.number()),
    orgId: v.string(),
    /** Owner's WorkOS user id. For personal workspaces (orgId = ""), this
     *  scopes the conversation to its owner; for team workspaces it records
     *  the channel connector and queries still use orgId. */
    userId: v.optional(v.string()),
    channelId: v.optional(v.id("channels")),
    service: conversationServiceValidator,
    orgAddress: v.string(),
    contactAddress: v.string(),
    contactName: v.optional(v.string()),
    customerId: v.optional(v.id("customers")),
    status: v.union(
      v.literal("open"),
      v.literal("snoozed"),
      v.literal("closed"),
      v.literal("booked"),
      v.literal("requires_user_input"),
    ),
    escalation: v.optional(
      v.object({
        question: v.string(),
        context: v.string(),
        escalatedAt: v.number(),
        sourceMessageId: v.optional(v.id("messages")),
      }),
    ),
    tags: v.optional(v.array(v.string())),
    assignedAgentId: v.optional(v.id("agents")),
    assignedUserId: v.optional(v.string()),
    assignToAiAgent: v.boolean(),
    excludeFromAiReplies: v.optional(v.boolean()),
    leadAssignmentFallback: v.optional(v.boolean()),
    metaConversationId: v.optional(v.string()),
    threadId: v.string(),
    threadHistoryBackfilledAt: v.optional(v.number()),
    lastMessageAt: v.number(),
    /** Last inbound (customer) message time — used for Meta messaging window checks. */
    lastCustomerMessageAt: v.optional(v.number()),
    whatsappReferralEntry: v.optional(whatsappReferralEntryValidator),
    whatsappFreeMessagingWindow: v.optional(
      whatsappFreeMessagingWindowValidator,
    ),
    lastMessagePreview: v.optional(v.string()),
    lastMessageSentByAi: v.optional(v.boolean()),
    unreadCount: v.number(),
    /** Set after AI lead labeling runs during initial Meta conversation sync. */
    syncLeadLabeledAt: v.optional(v.number()),
    /** Overall customer sentiment from the latest AI sentiment analysis run. */
    customerSentiment: v.optional(customerSentimentValidator),
    sentimentAnalyzedAt: v.optional(v.number()),
    sentimentSourceMessageMaxCreatedAt: v.optional(v.number()),
    advancedAnalyticsAnalyzedAt: v.optional(v.number()),
    advancedAnalyticsSourceMessageMaxCreatedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_orgId_and_lastMessageAt", ["orgId", "lastMessageAt"])
    .index("by_orgId_and_assignedUserId_and_lastMessageAt", [
      "orgId",
      "assignedUserId",
      "lastMessageAt",
    ])
    .index("by_userId_and_lastMessageAt", ["userId", "lastMessageAt"])
    .index("by_orgId_and_assignedAgentId_and_lastMessageAt", [
      "orgId",
      "assignedAgentId",
      "lastMessageAt",
    ])
    .index("by_userId_and_assignedAgentId_and_lastMessageAt", [
      "userId",
      "assignedAgentId",
      "lastMessageAt",
    ])
    .index("by_lastMessageAt", ["lastMessageAt"])
    .index("by_channel_and_contactAddress", ["channelId", "contactAddress"])
    .index("by_threadId", ["threadId"])
    .index("by_customerId", ["customerId"])
    .index("by_orgId_and_service_and_assignedAgentId_and_assignedUserId", [
      "orgId",
      "service",
      "assignedAgentId",
      "assignedUserId",
    ]),
  inboxEscalationCounts: defineTable({
    scopeKey: v.string(),
    count: v.number(),
  }).index("by_scopeKey", ["scopeKey"]),
  inboxEscalationCountMemberships: defineTable({
    summaryId: v.id("inboxConversationSummaries"),
    scopeKeys: v.array(v.string()),
  }).index("by_summaryId", ["summaryId"]),
  inboxConversationSummaries: defineTable({
    conversationId: v.id("conversations"),
    customerId: v.optional(v.id("customers")),
    channelId: v.id("channels"),
    orgId: v.string(),
    userId: v.optional(v.string()),
    assignedAgentId: v.optional(v.id("agents")),
    contactName: v.optional(v.string()),
    service: serviceValidator,
    lastMessagePreview: v.optional(v.string()),
    lastMessageSentByAi: v.optional(v.boolean()),
    lastMessageAt: v.number(),
    unreadCount: v.number(),
    status: v.union(
      v.literal("open"),
      v.literal("snoozed"),
      v.literal("closed"),
      v.literal("booked"),
      v.literal("requires_user_input"),
    ),
    assignedUserId: v.optional(v.string()),
    tags: v.array(v.string()),
    leadTemperature: v.optional(
      v.union(v.literal("Hot"), v.literal("Warm"), v.literal("Cold")),
    ),
    isEscalated: v.boolean(),
    hasBooking: v.boolean(),
    isChannelConnected: v.boolean(),
    updatedAt: v.number(),
  })
    .index("by_orgId_connected_status_lastMessageAt", [
      "orgId",
      "isChannelConnected",
      "status",
      "lastMessageAt",
    ])
    .index("by_orgId_assignedAgentId_connected_status_lastMessageAt", [
      "orgId",
      "assignedAgentId",
      "isChannelConnected",
      "status",
      "lastMessageAt",
    ])
    .index("by_userId_orgId_connected_status_lastMessageAt", [
      "userId",
      "orgId",
      "isChannelConnected",
      "status",
      "lastMessageAt",
    ])
    .index("by_userId_orgId_assignedAgentId_connected_status_lastMessageAt", [
      "userId",
      "orgId",
      "assignedAgentId",
      "isChannelConnected",
      "status",
      "lastMessageAt",
    ])
    .index("by_orgId_and_assignedUserId_and_lastMessageAt", [
      "orgId",
      "assignedUserId",
      "lastMessageAt",
    ])
    .index("by_conversationId", ["conversationId"])
    .index("by_customerId", ["customerId"])
    .index("by_channelId", ["channelId"])
    .index("by_orgId_and_isChannelConnected_and_lastMessageAt", [
      "orgId",
      "isChannelConnected",
      "lastMessageAt",
    ])
    .index("by_orgId_assignedAgentId_connected_lastMessageAt", [
      "orgId",
      "assignedAgentId",
      "isChannelConnected",
      "lastMessageAt",
    ])
    .index("by_userId_and_isChannelConnected_and_lastMessageAt", [
      "userId",
      "isChannelConnected",
      "lastMessageAt",
    ])
    .index("by_userId_assignedAgentId_connected_lastMessageAt", [
      "userId",
      "assignedAgentId",
      "isChannelConnected",
      "lastMessageAt",
    ]),
};
