import { defineTable } from "convex/server";
import { v } from "convex/values";
import { customerReferralValidator } from "../customerReferral";
import {
  customerServiceValidator,
  whatsappStagingSyncStatusValidator,
  whatsappConnectionAttemptStatusValidator,
} from "./validators";

export const whatsappConnectionAttemptsSchemaTables = {
  whatsappConnectionAttempts: defineTable({
    orgId: v.string(),
    connectedByUserId: v.string(),
    agentId: v.optional(v.id("agents")),
    status: whatsappConnectionAttemptStatusValidator,
    wabaId: v.optional(v.string()),
    wabaIds: v.optional(v.array(v.string())),
    phoneNumberId: v.optional(v.string()),
    channelId: v.optional(v.id("channels")),
    signupFinishedAt: v.optional(v.number()),
    mmLiteTermsSignedAt: v.optional(v.number()),
    partnerAppInstalledAt: v.optional(v.number()),
    syncStartedAt: v.optional(v.number()),
    lastError: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_wabaId", ["wabaId"])
    .index("by_channelId", ["channelId"])
    .index("by_orgId_and_status", ["orgId", "status"])
    .index("by_connectedByUserId_and_status", ["connectedByUserId", "status"])
    .index("by_connectedByUserId", ["connectedByUserId"]),
  whatsappHistorySyncBatches: defineTable({
    channelId: v.id("channels"),
    orgId: v.string(),
    phoneNumberId: v.string(),
    phase: v.optional(v.number()),
    chunkOrder: v.optional(v.number()),
    progress: v.optional(v.number()),
    status: whatsappStagingSyncStatusValidator,
    errorMessage: v.optional(v.string()),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
    updatedAt: v.number(),
  })
    .index("by_channelId", ["channelId"])
    .index("by_channelId_and_status", ["channelId", "status"])
    .index("by_channelId_and_phase_and_chunkOrder", [
      "channelId",
      "phase",
      "chunkOrder",
    ])
    .index("by_orgId", ["orgId"]),
  whatsappHistoryIngestThreads: defineTable({
    batchId: v.id("whatsappHistorySyncBatches"),
    channelId: v.id("channels"),
    orgId: v.string(),
    phoneNumberId: v.string(),
    whatsappThreadId: v.string(),
    contactAddress: v.string(),
    status: whatsappStagingSyncStatusValidator,
    errorMessage: v.optional(v.string()),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
    updatedAt: v.number(),
  })
    .index("by_batchId_and_status", ["batchId", "status"])
    .index("by_batchId_and_whatsappThreadId", ["batchId", "whatsappThreadId"])
    .index("by_channelId_and_status", ["channelId", "status"])
    .index("by_channelId_and_whatsappThreadId", [
      "channelId",
      "whatsappThreadId",
    ])
    .index("by_orgId", ["orgId"]),
  whatsappHistoryIngestMessages: defineTable({
    channelId: v.id("channels"),
    orgId: v.string(),
    batchId: v.id("whatsappHistorySyncBatches"),
    ingestThreadId: v.id("whatsappHistoryIngestThreads"),
    externalId: v.string(),
    whatsappThreadId: v.string(),
    direction: v.union(v.literal("incoming"), v.literal("outgoing")),
    content: v.string(),
    contentType: v.union(
      v.literal("text"),
      v.literal("image"),
      v.literal("audio"),
      v.literal("video"),
      v.literal("document"),
      v.literal("file"),
    ),
    timestampMs: v.number(),
    rawType: v.optional(v.string()),
    historyStatus: v.optional(
      v.union(
        v.literal("sent"),
        v.literal("delivered"),
        v.literal("read"),
        v.literal("failed"),
      ),
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_ingestThreadId_and_timestampMs", [
      "ingestThreadId",
      "timestampMs",
    ])
    .index("by_channelId_and_externalId", ["channelId", "externalId"])
    .index("by_channelId_and_whatsappThreadId_and_timestampMs", [
      "channelId",
      "whatsappThreadId",
      "timestampMs",
    ])
    .index("by_orgId", ["orgId"]),
  customers: defineTable({
    orgId: v.string(),
    /** Owner's WorkOS user id (personal workspaces) or channel connector (team). */
    userId: v.optional(v.string()),
    /** Agent this contact is segregated to (from the channel's defaultAgentId). */
    agentId: v.optional(v.id("agents")),
    service: customerServiceValidator,
    contactAddress: v.string(),
    whatsappUserId: v.optional(v.string()),
    whatsappUsername: v.optional(v.string()),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    searchText: v.optional(v.string()),
    tags: v.array(v.string()),
    leadTemperature: v.optional(
      v.union(v.literal("Hot"), v.literal("Warm"), v.literal("Cold")),
    ),
    notes: v.optional(v.string()),
    source: customerServiceValidator,
    firstReferral: v.optional(customerReferralValidator),
    latestReferral: v.optional(customerReferralValidator),
    latestAdReferral: v.optional(customerReferralValidator),
    firstSeenAt: v.number(),
    lastSeenAt: v.number(),
    lastConversationId: v.optional(v.id("conversations")),
    followUpPending: v.optional(v.boolean()),
    followUpAttempt: v.optional(v.number()),
    followUpPendingRuleId: v.optional(v.id("followUpRules")),
    followUpScheduledAt: v.optional(v.number()),
    customFields: v.optional(v.record(v.string(), v.string())),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_orgId_and_lastSeenAt", ["orgId", "lastSeenAt"])
    .searchIndex("search_searchText", {
      searchField: "searchText",
      filterFields: ["orgId"],
    })
    .index("by_orgId_and_service_and_contactAddress", [
      "orgId",
      "service",
      "contactAddress",
    ])
    .index("by_orgId_and_service_and_whatsappUserId", [
      "orgId",
      "service",
      "whatsappUserId",
    ])
    .index("by_userId_and_agentId_and_lastSeenAt", [
      "userId",
      "agentId",
      "lastSeenAt",
    ])
    .index("by_orgId_and_agentId_and_lastSeenAt", [
      "orgId",
      "agentId",
      "lastSeenAt",
    ]),
  customerTags: defineTable({
    workspaceKey: v.string(),
    tag: v.string(),
  }).index("by_workspaceKey_and_tag", ["workspaceKey", "tag"]),
};
