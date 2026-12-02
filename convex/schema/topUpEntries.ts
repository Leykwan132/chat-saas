import { defineTable } from "convex/server";
import { v } from "convex/values";
import { aiReplyAudienceValidator } from "../leadRouting/audience";

export const topUpEntriesSchemaTables = {
  topUpEntries: defineTable({
    userId: v.optional(v.id("users")),
    source: v.optional(
      v.union(
        v.literal("purchase"),
        v.literal("referral"),
        v.literal("manual"),
      ),
    ),
    grantedCredits: v.optional(v.number()),
    usedCredits: v.optional(v.number()),
    label: v.optional(v.string()),
    stripePaymentIntentId: v.optional(v.string()),
    /** @deprecated legacy scope field, use userId */
    orgId: v.optional(v.string()),
    /** @deprecated migrated to userId (was already userId in legacy) */
    amount: v.optional(v.number()),
    /** @deprecated migrated to grantedCredits - usedCredits */
    balance: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId_and_createdAt", ["userId", "createdAt"])
    .index("by_stripePaymentIntentId", ["stripePaymentIntentId"]),
  referralCodes: defineTable({
    userId: v.id("users"),
    code: v.string(),
    successfulReferralCount: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_code", ["code"]),
  referralRedemptions: defineTable({
    referralCodeId: v.id("referralCodes"),
    referrerUserId: v.id("users"),
    referredUserId: v.id("users"),
    rewardCredits: v.number(),
    referrerTopUpEntryId: v.id("topUpEntries"),
    referredTopUpEntryId: v.id("topUpEntries"),
    completedAt: v.number(),
  })
    .index("by_referredUserId", ["referredUserId"])
    .index("by_referrerUserId_and_completedAt", [
      "referrerUserId",
      "completedAt",
    ]),
  creditLogs: defineTable({
    teamId: v.optional(v.id("teams")),
    orgId: v.string(),
    userId: v.optional(v.id("users")),
    amount: v.number(),
    type: v.union(
      v.literal("deduction"),
      v.literal("top_up"),
      v.literal("grant"),
    ),
    eventType: v.optional(
      v.union(
        v.literal("monthly_reset"),
        v.literal("usage"),
        v.literal("top_up"),
        v.literal("grant"),
        v.literal("adjustment"),
      ),
    ),
    label: v.optional(v.string()),
    balanceBefore: v.number(),
    balanceAfter: v.number(),
    monthlyCreditsBefore: v.optional(v.number()),
    monthlyCreditsAfter: v.optional(v.number()),
    purchasedCreditsBefore: v.optional(v.number()),
    purchasedCreditsAfter: v.optional(v.number()),
    creditCost: v.optional(v.number()),
    modelId: v.optional(v.string()),
    agentId: v.optional(v.id("agents")),
    agentName: v.optional(v.string()),
    conversationId: v.optional(v.id("conversations")),
    reason: v.optional(v.string()),
    stripePaymentIntentId: v.optional(v.string()),
    periodId: v.optional(v.id("userCreditPeriods")),
    /** @deprecated migrated to periodId */
    creditPeriodId: v.optional(v.string()),
    topUpEntryId: v.optional(v.id("topUpEntries")),
    deductionSource: v.optional(
      v.union(v.literal("monthly"), v.literal("top_up")),
    ),
    createdAt: v.number(),
  })
    .index("by_orgId", ["orgId"])
    .index("by_createdAt", ["createdAt"])
    .index("by_orgId_and_createdAt", ["orgId", "createdAt"])
    .index("by_teamId_and_createdAt", ["teamId", "createdAt"])
    .index("by_userId_and_createdAt", ["userId", "createdAt"])
    .index("by_userId_and_eventType_and_createdAt", [
      "userId",
      "eventType",
      "createdAt",
    ])
    .index("by_stripePaymentIntentId", ["stripePaymentIntentId"]),
  creditUsageEvents: defineTable({
    userId: v.id("users"),
    orgId: v.optional(v.string()),
    agentId: v.optional(v.id("agents")),
    modelId: v.optional(v.string()),
    credits: v.number(),
    conversationId: v.optional(v.id("conversations")),
    creditLogId: v.id("creditLogs"),
    createdAt: v.number(),
  })
    .index("by_userId_and_createdAt", ["userId", "createdAt"])
    .index("by_agentId_and_createdAt", ["agentId", "createdAt"])
    .index("by_orgId_and_createdAt", ["orgId", "createdAt"])
    .index("by_creditLogId", ["creditLogId"]),
  processedStripePayments: defineTable({
    stripePaymentIntentId: v.string(),
    orgId: v.string(),
    creditsGranted: v.number(),
    processedAt: v.number(),
  }).index("by_stripePaymentIntentId", ["stripePaymentIntentId"]),
  leadAssignmentSettings: defineTable({
    agentId: v.id("agents"),
    method: v.union(
      v.literal("balanced"),
      v.literal("round_robin"),
      v.literal("priority"),
      v.literal("tags"),
      v.literal("manual"),
    ),
    aiEnabledOnInbound: v.boolean(),
    aiReplyAudience: v.optional(aiReplyAudienceValidator),
    aiNewCustomersSince: v.optional(v.number()),
    aiWhenOutsideSchedule: v.optional(v.boolean()),
    tagRules: v.optional(
      v.array(
        v.object({
          tag: v.string(),
          workosUserId: v.string(),
        }),
      ),
    ),
    lastAssignedWorkosUserId: v.optional(v.string()),
    lastAssignedAt: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_agentId", ["agentId"]),
  userSchedules: defineTable({
    agentId: v.id("agents"),
    workosUserId: v.string(),
    mode: v.union(v.literal("manual"), v.literal("scheduled")),
    manualStatus: v.union(v.literal("available"), v.literal("away")),
    timezone: v.string(),
    enabled: v.boolean(),
    assignmentPriority: v.optional(v.number()),
    note: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_agentId", ["agentId"])
    .index("by_agentId_and_workosUserId", ["agentId", "workosUserId"]),
  userShifts: defineTable({
    userScheduleId: v.id("userSchedules"),
    dayOfWeek: v.number(),
    startMinutes: v.number(),
    endMinutes: v.number(),
  }).index("by_userScheduleId", ["userScheduleId"]),
  userTimeOff: defineTable({
    userScheduleId: v.id("userSchedules"),
    startAt: v.number(),
    endAt: v.number(),
    label: v.optional(v.string()),
  }).index("by_userScheduleId", ["userScheduleId"]),
};
