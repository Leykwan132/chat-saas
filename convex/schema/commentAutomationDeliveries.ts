import { defineTable } from "convex/server";
import { v } from "convex/values";
import {
  webWidgetLayoutValidator,
  webWidgetHomeValidator,
  webWidgetLeadFormValidator,
  webWidgetModeValidator,
  webWidgetSuggestionsValidator,
  webWidgetThemeValidator,
} from "../webWidgetValidators";
import {
  whatsappSyncTypeValidator,
  whatsappSyncRequestStatusValidator,
} from "./validators";

export const commentAutomationDeliveriesSchemaTables = {
  commentAutomationDeliveries: defineTable({
    automationId: v.id("commentAutomations"),
    channelId: v.id("channels"),
    externalCommentId: v.string(),
    contactAddress: v.string(),
    contactName: v.optional(v.string()),
    commentText: v.string(),
    commentCreatedAt: v.number(),
    conversationId: v.optional(v.id("conversations")),
    customerId: v.optional(v.id("customers")),
    privateStatus: v.union(
      v.literal("pending"),
      v.literal("sending"),
      v.literal("sent"),
      v.literal("failed"),
    ),
    publicStatus: v.optional(v.union(v.literal("sent"), v.literal("failed"))),
    privateError: v.optional(v.string()),
    publicError: v.optional(v.string()),
    sentAt: v.optional(v.number()),
    respondedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_externalCommentId", ["externalCommentId"])
    .index("by_automationId_and_createdAt", ["automationId", "createdAt"])
    .index("by_channelId_and_contactAddress_and_respondedAt", [
      "channelId",
      "contactAddress",
      "respondedAt",
    ]),
  webWidgetSettings: defineTable({
    channelId: v.id("channels"),
    agentId: v.id("agents"),
    orgId: v.string(),
    connectedByUserId: v.string(),
    publicKey: v.string(),
    enabled: v.boolean(),
    agentDisplayName: v.string(),
    placeholder: v.optional(v.string()),
    suggestions: v.optional(webWidgetSuggestionsValidator),
    suggestionsEnabled: v.optional(v.boolean()),
    layout: v.optional(webWidgetLayoutValidator),
    theme: v.optional(webWidgetThemeValidator),
    home: v.optional(webWidgetHomeValidator),
    leadForm: v.optional(webWidgetLeadFormValidator),
    iconStorageId: v.optional(v.id("_storage")),
    hidePoweredBy: v.optional(v.boolean()),
    mode: v.optional(webWidgetModeValidator),
    traditionalLabel: v.optional(v.string()),
    traditionalPrefillMessage: v.optional(v.string()),
    traditionalMainColor: v.optional(v.string()),
    traditionalIconStorageId: v.optional(v.id("_storage")),
    traditionalHidePoweredBy: v.optional(v.boolean()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_publicKey", ["publicKey"])
    .index("by_channelId", ["channelId"])
    .index("by_agentId", ["agentId"])
    .index("by_orgId", ["orgId"]),
  avatarConfigurations: defineTable({
    channelId: v.id("channels"),
    agentId: v.id("agents"),
    orgId: v.string(),
    connectedByUserId: v.string(),
    publicKey: v.string(),
    enabled: v.boolean(),
    avatarId: v.optional(v.string()),
    avatarName: v.optional(v.string()),
    avatarPreviewUrl: v.optional(v.string()),
    coverImageR2Key: v.optional(v.string()),
    coverImageType: v.optional(v.union(v.literal("image"), v.literal("video"))),
    backgroundR2Key: v.optional(v.string()),
    backgroundType: v.optional(v.union(v.literal("image"), v.literal("video"))),
    voiceId: v.optional(v.string()),
    voiceName: v.optional(v.string()),
    voiceLanguage: v.optional(v.string()),
    voiceGender: v.optional(v.string()),
    geminiVoice: v.optional(v.string()),
    language: v.string(),
    providerContextId: v.optional(v.string()),
    providerContextPrompt: v.optional(v.string()),
    providerContextOpeningText: v.optional(v.string()),
    providerEmbedId: v.optional(v.string()),
    providerEmbedUrl: v.optional(v.string()),
    providerEmbedScript: v.optional(v.string()),
    providerEmbedSandbox: v.optional(v.boolean()),
    embedCreatedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_publicKey", ["publicKey"])
    .index("by_channelId", ["channelId"])
    .index("by_agentId", ["agentId"])
    .index("by_orgId", ["orgId"])
    .index("by_connectedByUserId", ["connectedByUserId"]),
  avatarSessions: defineTable({
    configurationId: v.id("avatarConfigurations"),
    sessionId: v.string(),
    visitorId: v.string(),
    conversationId: v.optional(v.id("conversations")),
    isSandbox: v.boolean(),
    status: v.union(
      v.literal("active"),
      v.literal("stopped"),
      v.literal("failed"),
    ),
    startedAt: v.number(),
    stoppedAt: v.optional(v.number()),
    durationMs: v.optional(v.number()),
    endReason: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_sessionId", ["sessionId"])
    .index("by_configurationId_and_startedAt", [
      "configurationId",
      "startedAt",
    ]),
  avatarEvents: defineTable({
    sessionId: v.string(),
    eventId: v.string(),
    eventType: v.string(),
    sourceEventId: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_eventId", ["eventId"])
    .index("by_sessionId_and_createdAt", ["sessionId", "createdAt"]),
  whatsappSyncRequests: defineTable({
    channelId: v.id("channels"),
    orgId: v.string(),
    wabaId: v.optional(v.string()),
    phoneNumberId: v.string(),
    syncType: whatsappSyncTypeValidator,
    requestId: v.optional(v.string()),
    status: whatsappSyncRequestStatusValidator,
    errorMessage: v.optional(v.string()),
    errorCode: v.optional(v.number()),
    createdAt: v.number(),
    requestedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    updatedAt: v.number(),
  })
    .index("by_requestId", ["requestId"])
    .index("by_channelId_and_syncType", ["channelId", "syncType"])
    .index("by_phoneNumberId", ["phoneNumberId"])
    .index("by_orgId", ["orgId"]),
  whatsappAccountUpdates: defineTable({
    wabaId: v.string(),
    event: v.string(),
    phoneNumber: v.optional(v.string()),
    ownerBusinessId: v.optional(v.string()),
    partnerAppId: v.optional(v.string()),
    eventAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_wabaId", ["wabaId"])
    .index("by_wabaId_and_event", ["wabaId", "event"]),
};
