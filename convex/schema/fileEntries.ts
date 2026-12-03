import { defineTable } from "convex/server";
import { v } from "convex/values";
import {
  serviceValidator,
  whatsappHistorySyncStatusValidator,
  whatsappContactSyncStatusValidator,
} from "./validators";

export const fileEntriesSchemaTables = {
  fileEntries: defineTable({
    agentId: v.id("agents"),
    title: v.optional(v.string()),
    fileName: v.string(),
    fileSize: v.number(),
    status: v.optional(
      v.union(
        v.literal("pending"),
        v.literal("queued"),
        v.literal("processing"),
        v.literal("completed"),
        v.literal("failed"),
        v.literal("deleting"),
      ),
    ),
    cfItemId: v.optional(v.string()),
    ragEntryId: v.optional(v.string()),
    extractedText: v.optional(v.string()),
    previewR2Key: v.optional(v.string()),
    userId: v.string(),
    orgId: v.string(),
    createdAt: v.number(),
  })
    .index("by_agentId", ["agentId"])
    .index("by_userId_and_orgId", ["userId", "orgId"])
    .index("by_orgId", ["orgId"]),
  webEntries: defineTable({
    agentId: v.id("agents"),
    url: v.string(),
    fileSize: v.number(),
    status: v.optional(
      v.union(
        v.literal("gettingLinks"),
        v.literal("linksObtained"),
        v.literal("gettingMarkdown"),
        v.literal("completed"),
        v.literal("failed"),
        v.literal("deleting"),
      ),
    ),
    cfItemId: v.optional(v.string()),
    ragEntryId: v.optional(v.string()),
    markdownStorageId: v.optional(v.id("_storage")),
    markdownR2Key: v.optional(v.string()),
    parentUrl: v.optional(v.string()),
    parentId: v.optional(v.id("webEntries")),
    userId: v.string(),
    orgId: v.string(),
    createdAt: v.number(),
  })
    .index("by_agentId", ["agentId"])
    .index("by_userId_and_orgId", ["userId", "orgId"])
    .index("by_orgId", ["orgId"]),
  qaEntries: defineTable({
    agentId: v.id("agents"),
    question: v.string(),
    answer: v.string(),
    fileSize: v.number(),
    status: v.optional(
      v.union(
        v.literal("pending"),
        v.literal("queued"),
        v.literal("processing"),
        v.literal("completed"),
        v.literal("failed"),
        v.literal("deleting"),
      ),
    ),
    cfItemId: v.optional(v.string()),
    ragEntryId: v.optional(v.string()),
    userId: v.string(),
    orgId: v.string(),
    createdAt: v.number(),
  })
    .index("by_agentId", ["agentId"])
    .index("by_userId_and_orgId", ["userId", "orgId"])
    .index("by_orgId", ["orgId"]),
  channels: defineTable({
    orgId: v.string(),
    service: serviceValidator,
    wabaId: v.optional(v.string()),
    wabaIds: v.optional(v.array(v.string())),
    phoneNumberId: v.optional(v.string()),
    displayPhoneNumber: v.optional(v.string()),
    igUserId: v.optional(v.string()),
    instagramPageId: v.optional(v.string()),
    pageId: v.optional(v.string()),
    // Facebook user id of the person who completed the Messenger connect.
    // Meta deliver Deauthorize / Data Deletion callbacks at the FB-user
    // level (not the Page level), so we need this to resolve which channel
    // row(s) to disconnect when those callbacks fire.
    fbUserId: v.optional(v.string()),
    displayUsername: v.optional(v.string()),
    accessToken: v.optional(v.string()),
    tokenExpiresAt: v.optional(v.number()),
    status: v.union(
      v.literal("pending"),
      v.literal("connected"),
      v.literal("disconnected"),
      v.literal("error"),
    ),
    progressStep: v.optional(
      v.union(
        v.literal("linking"),
        v.literal("subscribing"),
        v.literal("registering"),
        v.literal("exchanging"),
        v.literal("backfilling"),
      ),
    ),
    mmLiteTermsSignedAt: v.optional(v.number()),
    partnerAppInstalledAt: v.optional(v.number()),
    coexistenceSyncStartedAt: v.optional(v.number()),
    historySyncPhase: v.optional(v.number()),
    historySyncChunkOrder: v.optional(v.number()),
    historySyncProgress: v.optional(v.number()),
    historySyncCompletedBatchCount: v.optional(v.number()),
    historySyncTotalBatchCount: v.optional(v.number()),
    historySyncStatus: v.optional(whatsappHistorySyncStatusValidator),
    historySyncUpdatedAt: v.optional(v.number()),
    historySyncError: v.optional(v.string()),
    contactSyncStartedAt: v.optional(v.number()),
    contactSyncLastEventAt: v.optional(v.number()),
    contactSyncStatus: v.optional(whatsappContactSyncStatusValidator),
    lastError: v.optional(v.string()),
    connectedByUserId: v.string(),
    defaultAgentId: v.optional(v.id("agents")),
    conversationCount: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_orgId_and_service", ["orgId", "service"])
    .index("by_phoneNumberId", ["phoneNumberId"])
    .index("by_wabaId", ["wabaId"])
    .index("by_igUserId", ["igUserId"])
    .index("by_instagramPageId", ["instagramPageId"])
    .index("by_pageId", ["pageId"])
    .index("by_fbUserId", ["fbUserId"])
    .index("by_defaultAgentId_and_service", ["defaultAgentId", "service"])
    .index("by_connectedByUserId", ["connectedByUserId"]),
  commentAutomations: defineTable({
    orgId: v.string(),
    agentId: v.optional(v.id("agents")),
    name: v.string(),
    status: v.union(v.literal("inactive"), v.literal("active")),
    trigger: v.union(v.literal("any_comment"), v.literal("keywords")),
    keywords: v.array(v.string()),
    privateMessage: v.string(),
    publicReply: v.optional(v.string()),
    sentCount: v.number(),
    respondedCount: v.number(),
    createdByUserId: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_orgId", ["orgId"])
    .index("by_orgId_and_agentId", ["orgId", "agentId"]),
  commentAutomationPages: defineTable({
    automationId: v.id("commentAutomations"),
    channelId: v.id("channels"),
    subscriptionStatus: v.union(
      v.literal("pending"),
      v.literal("subscribed"),
      v.literal("failed"),
    ),
    subscriptionError: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_automationId", ["automationId"])
    .index("by_automationId_and_channelId", ["automationId", "channelId"])
    .index("by_channelId", ["channelId"]),
};
