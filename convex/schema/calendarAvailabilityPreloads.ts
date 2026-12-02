import { defineTable } from "convex/server";
import { v } from "convex/values";

export const calendarAvailabilityPreloadsSchemaTables = {
  calendarAvailabilityPreloads: defineTable({
    teamId: v.id("teams"),
    agentId: v.id("agents"),
    windowStartAt: v.number(),
    windowEndAt: v.number(),
    userIds: v.array(v.id("users")),
    state: v.union(v.literal("pending"), v.literal("ready")),
    phase: v.union(
      v.literal("cleanup"),
      v.literal("repair"),
      v.literal("load"),
    ),
    generation: v.number(),
    nextUserIndex: v.number(),
    revision: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
    completedAt: v.optional(v.number()),
  }).index("by_teamId_and_agentId_and_windowStartAt_and_windowEndAt", [
    "teamId",
    "agentId",
    "windowStartAt",
    "windowEndAt",
  ]),
  calendarAvailabilityPreloadUsers: defineTable({
    preloadId: v.id("calendarAvailabilityPreloads"),
    teamId: v.id("teams"),
    userId: v.id("users"),
    generation: v.number(),
    safe: v.boolean(),
    intervals: v.array(
      v.object({
        eventId: v.id("calendarEvents"),
        startAt: v.number(),
        endAt: v.number(),
        externalOwnerUserId: v.optional(v.id("users")),
      }),
    ),
    updatedAt: v.number(),
  })
    .index("by_preloadId", ["preloadId"])
    .index("by_preloadId_and_generation", ["preloadId", "generation"])
    .index("by_preloadId_and_userId", ["preloadId", "userId"])
    .index("by_teamId", ["teamId"]),
  whatsappBroadcastSchedules: defineTable({
    agentId: v.id("agents"),
    orgId: v.string(),
    channelId: v.id("channels"),
    templateName: v.string(),
    templateLanguage: v.string(),
    scheduledAt: v.number(),
    status: v.union(
      v.literal("pending"),
      v.literal("processing"),
      v.literal("completed"),
      v.literal("failed"),
      v.literal("cancelled"),
    ),
    createdBy: v.string(),
    createdAt: v.number(),
    totalCount: v.number(),
    processedAt: v.optional(v.number()),
    okCount: v.optional(v.number()),
    failCount: v.optional(v.number()),
    errorMessage: v.optional(v.string()),
  })
    .index("by_agentId_and_scheduledAt", ["agentId", "scheduledAt"])
    .index("by_orgId_and_status", ["orgId", "status"]),
  whatsappBroadcastRecipients: defineTable({
    scheduleId: v.id("whatsappBroadcastSchedules"),
    orgId: v.string(),
    customerId: v.id("customers"),
    status: v.union(
      v.literal("pending"),
      v.literal("processing"),
      v.literal("completed"),
      v.literal("failed"),
    ),
    processedAt: v.optional(v.number()),
    errorMessage: v.optional(v.string()),
    messageId: v.optional(v.id("messages")),
  })
    .index("by_scheduleId", ["scheduleId"])
    .index("by_scheduleId_and_status", ["scheduleId", "status"])
    .index("by_orgId", ["orgId"]),
  followUpRules: defineTable({
    agentId: v.id("agents"),
    orgId: v.string(),
    channelId: v.id("channels"),
    name: v.string(),
    attempts: v.array(
      v.object({
        attemptNumber: v.number(),
        templateName: v.string(),
        templateLanguage: v.string(),
      }),
    ),
    maxAttempts: v.number(),
    triggerDelayHours: v.number(),
    intervalHours: v.number(),
    audienceLeadTemperatures: v.array(
      v.union(v.literal("Hot"), v.literal("Warm"), v.literal("Cold")),
    ),
    audienceTags: v.optional(v.array(v.string())),
    isActive: v.boolean(),
    messagesSentCount: v.optional(v.number()),
    repliesReceivedCount: v.optional(v.number()),
    estimatedCostPerCustomer: v.optional(v.number()),
    createdBy: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_agentId", ["agentId"])
    .index("by_orgId_and_isActive", ["orgId", "isActive"]),
  followUpSends: defineTable({
    ruleId: v.id("followUpRules"),
    orgId: v.string(),
    recipientPhone: v.string(),
    recipientName: v.optional(v.string()),
    attemptNumber: v.number(),
    templateName: v.string(),
    templateLanguage: v.string(),
    sentAt: v.number(),
    status: v.union(
      v.literal("sent"),
      v.literal("delivered"),
      v.literal("failed"),
    ),
    estCostMyr: v.number(),
    errorMessage: v.optional(v.string()),
  })
    .index("by_ruleId_and_sentAt", ["ruleId", "sentAt"])
    .index("by_orgId", ["orgId"]),
  rawAgentUsage: defineTable({
    userId: v.optional(v.string()),
    threadId: v.optional(v.string()),
    agentId: v.optional(v.id("agents")),
    agentName: v.optional(v.string()),
    model: v.string(),
    provider: v.string(),
    usage: v.object({
      promptTokens: v.number(),
      completionTokens: v.number(),
      totalTokens: v.number(),
      reasoningTokens: v.optional(v.number()),
      cachedInputTokens: v.optional(v.number()),
    }),
    providerMetadata: v.optional(v.any()),
    createdAt: v.number(),
  }).index("by_agentId", ["agentId"]),
};
