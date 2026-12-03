import { defineTable } from "convex/server";
import { v } from "convex/values";
import {
  broadcastPresentationValidator,
  messageKindValidator,
} from "../broadcastMessageValidators";
import { whatsappReferralValidator } from "../whatsappReferral";
import { conversationServiceValidator } from "./validators";

export const messagesSchemaTables = {
  messages: defineTable({
    orgId: v.string(),
    conversationId: v.id("conversations"),
    channelId: v.optional(v.id("channels")),
    service: conversationServiceValidator,
    externalId: v.optional(v.string()),
    orgAddress: v.string(),
    contactAddress: v.string(),
    direction: v.union(v.literal("incoming"), v.literal("outgoing")),
    agentId: v.optional(v.id("agents")),
    authorUserId: v.optional(v.string()),
    contentType: v.union(
      v.literal("text"),
      v.literal("image"),
      v.literal("audio"),
      v.literal("file"),
      v.literal("video"),
      v.literal("document"),
      v.literal("unknown"),
    ),
    content: v.string(),
    mediaUrl: v.optional(v.string()),
    messageKind: v.optional(messageKindValidator),
    broadcastPresentation: v.optional(broadcastPresentationValidator),
    workflowAutomationSource: v.optional(
      v.union(
        v.literal("workflowReminder"),
        v.literal("workflowFollowUp"),
        v.literal("commentAutomation"),
      ),
    ),
    status: v.optional(
      v.union(
        v.literal("queued"),
        v.literal("sent"),
        v.literal("delivered"),
        v.literal("read"),
        v.literal("failed"),
      ),
    ),
    statusUpdatedAt: v.optional(v.number()),
    readAt: v.optional(v.number()),
    editedAt: v.optional(v.number()),
    lastEditEventId: v.optional(v.string()),
    revokedAt: v.optional(v.number()),
    whatsappReferral: v.optional(whatsappReferralValidator),
    receiptMetadata: v.optional(
      v.object({
        source: v.union(
          v.literal("whatsapp_status"),
          v.literal("instagram_seen"),
          v.literal("messenger_read"),
        ),
        providerMessageId: v.optional(v.string()),
        providerTimestamp: v.optional(v.number()),
        watermark: v.optional(v.number()),
        pricing: v.optional(
          v.object({
            billable: v.boolean(),
            pricingModel: v.string(),
            type: v.string(),
            category: v.string(),
            recordedAt: v.number(),
          }),
        ),
      }),
    ),
    failureReason: v.optional(v.string()),
    agentMessageId: v.optional(v.string()),
    sourceEventId: v.optional(v.string()),
    llmModel: v.optional(v.string()),
    creditsCharged: v.optional(v.number()),
    reactions: v.optional(
      v.array(
        v.object({
          emoji: v.string(),
          source: v.union(
            v.literal("customer"),
            v.literal("human"),
            v.literal("ai"),
          ),
          actorKey: v.string(),
          actorUserId: v.optional(v.string()),
          actorAgentId: v.optional(v.id("agents")),
          actorName: v.optional(v.string()),
          externalReactionMessageId: v.optional(v.string()),
          createdAt: v.number(),
          updatedAt: v.number(),
        }),
      ),
    ),
    createdAt: v.number(),
  })
    .index("by_conversation_reply_status", [
      "conversationId",
      "direction",
      "status",
      "revokedAt",
      "createdAt",
    ])
    .index("by_conversationId_and_createdAt", ["conversationId", "createdAt"])
    .index("by_agentId_and_createdAt", ["agentId", "createdAt"])
    .index("by_agentMessageId", ["agentMessageId"])
    .index("by_externalId", ["externalId"])
    .index("by_orgId", ["orgId"])
    .index("by_orgId_and_createdAt", ["orgId", "createdAt"]),
  pendingOutboundReceiptEvents: defineTable({
    externalId: v.string(),
    channelId: v.id("channels"),
    status: v.union(
      v.literal("queued"),
      v.literal("sent"),
      v.literal("delivered"),
      v.literal("read"),
      v.literal("failed"),
    ),
    timestampMs: v.optional(v.number()),
    failureReason: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_externalId_and_channelId", ["externalId", "channelId"]),
  agentOverviewDailyConversationFacts: defineTable({
    agentId: v.id("agents"),
    conversationId: v.id("conversations"),
    orgId: v.string(),
    timeZone: v.string(),
    date: v.string(),
    createdAt: v.number(),
  })
    .index("by_agentId_and_timeZone_and_date", ["agentId", "timeZone", "date"])
    .index("by_agentId_and_conversationId_and_timeZone_and_date", [
      "agentId",
      "conversationId",
      "timeZone",
      "date",
    ])
    .index("by_orgId", ["orgId"]),
  agentOverviewHumanEscalationFacts: defineTable({
    agentId: v.id("agents"),
    conversationId: v.id("conversations"),
    conversationLogId: v.optional(v.id("conversationLogs")),
    orgId: v.string(),
    timeZone: v.string(),
    date: v.string(),
    createdAt: v.number(),
  })
    .index("by_agentId_and_timeZone_and_date", ["agentId", "timeZone", "date"])
    .index("by_conversationLogId", ["conversationLogId"])
    .index("by_orgId", ["orgId"]),
  conversationAnalyticsFacts: defineTable({
    orgId: v.string(),
    conversationId: v.id("conversations"),
    service: conversationServiceValidator,
    channelId: v.optional(v.id("channels")),
    assignedUserId: v.optional(v.string()),
    customerId: v.optional(v.id("customers")),
    firstCustomerMessageAt: v.optional(v.number()),
    firstOutgoingAt: v.optional(v.number()),
    firstHumanOutgoingAt: v.optional(v.number()),
    conversionDurationMs: v.optional(v.number()),
    firstReplyDurationMs: v.optional(v.number()),
    firstHumanReplyDurationMs: v.optional(v.number()),
    incomingMessageCount: v.number(),
    outgoingMessageCount: v.number(),
    humanMessageCount: v.number(),
    aiMessageCount: v.number(),
    convertedAt: v.optional(v.number()),
    droppedAt: v.optional(v.number()),
    topicId: v.optional(v.id("conversationTopics")),
    sourceMessageMaxCreatedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_conversationId", ["conversationId"])
    .index("by_orgId_and_updatedAt", ["orgId", "updatedAt"])
    .index("by_orgId_and_conversationId", ["orgId", "conversationId"]),
};
