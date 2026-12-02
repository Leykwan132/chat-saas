import { defineTable } from "convex/server";
import { v } from "convex/values";
import { MediaUploadPurpose } from "../../shared/mediaUploadPurpose";
import {
  customerSentimentValidator,
  conversationServiceValidator,
  analyticsMetricValidator,
} from "./validators";

export const conversationAnalyticsRefreshRequestsSchemaTables = {
  conversationAnalyticsRefreshRequests: defineTable({
    conversationId: v.id("conversations"),
    revision: v.number(),
    requestedAt: v.number(),
  }).index("by_conversationId", ["conversationId"]),
  conversationAnalyticsDirtyRequests: defineTable({
    conversationId: v.id("conversations"),
    revision: v.number(),
    requestedAt: v.number(),
    nextAttemptAt: v.number(),
    earliestDirtyMessageAt: v.optional(v.number()),
  })
    .index("by_conversationId", ["conversationId"])
    .index("by_nextAttemptAt", ["nextAttemptAt"]),
  conversationAnalyticsProjectionStates: defineTable({
    conversationId: v.id("conversations"),
    firstCustomerMessageAt: v.optional(v.number()),
    firstOutgoingAt: v.optional(v.number()),
    firstHumanOutgoingAt: v.optional(v.number()),
    firstHumanMessageId: v.optional(v.id("messages")),
    firstHumanMemberUserId: v.optional(v.string()),
    convertedAt: v.optional(v.number()),
    droppedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_conversationId", ["conversationId"]),
  analyticsMetricEntries: defineTable({
    namespace: v.string(),
    sortKey: v.number(),
    value: v.number(),
    metric: analyticsMetricValidator,
    orgId: v.string(),
    memberUserId: v.optional(v.string()),
    service: v.optional(conversationServiceValidator),
    channelId: v.optional(v.id("channels")),
    topicId: v.optional(v.id("conversationTopics")),
    sourceConversationId: v.optional(v.id("conversations")),
    sourceMessageId: v.optional(v.id("messages")),
    sourceKey: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_sourceKey", ["sourceKey"])
    .index("by_sourceConversationId", ["sourceConversationId"])
    .index("by_sourceConversationId_and_sourceKey", [
      "sourceConversationId",
      "sourceKey",
    ])
    .index("by_sourceConversationId_and_metric_and_sourceKey", [
      "sourceConversationId",
      "metric",
      "sourceKey",
    ])
    .index("by_orgId_and_metric_and_sortKey", ["orgId", "metric", "sortKey"]),
  conversationTopics: defineTable({
    orgId: v.string(),
    name: v.string(),
    slug: v.string(),
    aliases: v.optional(v.array(v.string())),
    totalCount: v.number(),
    weekCount: v.number(),
    lastSeenAt: v.number(),
    description: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_orgId_and_slug", ["orgId", "slug"])
    .index("by_orgId_and_totalCount", ["orgId", "totalCount"])
    .index("by_orgId_and_weekCount", ["orgId", "weekCount"]),
  conversationTopicAssignments: defineTable({
    orgId: v.string(),
    conversationId: v.id("conversations"),
    topicId: v.id("conversationTopics"),
    confidence: v.number(),
    summary: v.optional(v.string()),
    rank: v.optional(v.number()),
    detectedAt: v.number(),
    sourceMessageMaxCreatedAt: v.optional(v.number()),
    customerSentiment: v.optional(customerSentimentValidator),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_conversationId", ["conversationId"])
    .index("by_conversationId_and_topicId", ["conversationId", "topicId"])
    .index("by_orgId_and_detectedAt", ["orgId", "detectedAt"])
    .index("by_topicId", ["topicId"]),
  oauthSessions: defineTable({
    csrf: v.string(),
    service: v.union(v.literal("instagram"), v.literal("messenger")),
    orgId: v.string(),
    userId: v.string(),
    returnPath: v.string(),
    expiresAt: v.number(),
    consumed: v.boolean(),
    // Messenger OAuth redirect flow: when the user owns multiple Pages we
    // stash the user access token between the callback and the in-app
    // Page picker (authorization codes are single-use).
    pendingUserAccessToken: v.optional(v.string()),
    enableCommentWebhooks: v.optional(v.boolean()),
    agentId: v.optional(v.id("agents")),
  })
    .index("by_csrf", ["csrf"])
    .index("by_orgId", ["orgId"]),
  mediaUploads: defineTable({
    clientId: v.string(),
    orgId: v.string(),
    userId: v.string(),
    status: v.union(
      v.literal("queued"),
      v.literal("uploading"),
      v.literal("ready"),
      v.literal("failed"),
      v.literal("cancelled"),
      v.literal("deleting"),
    ),
    r2Key: v.optional(v.string()),
    publicUrl: v.optional(v.string()),
    mediaType: v.string(),
    filename: v.optional(v.string()),
    fileSize: v.optional(v.number()),
    purpose: v.optional(
      v.union(
        v.literal(MediaUploadPurpose.KnowledgeBase),
        v.literal(MediaUploadPurpose.WorkflowSendMedia),
      ),
    ),
    agentId: v.optional(v.id("agents")),
    workflowNodeId: v.optional(v.id("workflowNodes")),
    collectionName: v.optional(v.string()),
    error: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_orgId_userId_clientId", ["orgId", "userId", "clientId"])
    .index("by_orgId_userId", ["orgId", "userId"])
    .index("by_orgId", ["orgId"])
    .index("by_agentId", ["agentId"])
    .index("by_workflowNodeId", ["workflowNodeId"]),
  userCreditPeriods: defineTable({
    userId: v.id("users"),
    periodStart: v.number(),
    periodEnd: v.number(),
    grantedCredits: v.number(),
    usedCredits: v.number(),
    planKey: v.optional(
      v.union(
        v.literal("free"),
        v.literal("starter"),
        v.literal("growth"),
        v.literal("business"),
      ),
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId_and_periodStart", ["userId", "periodStart"])
    .index("by_userId_and_periodEnd", ["userId", "periodEnd"])
    .index("by_periodEnd", ["periodEnd"]),
};
