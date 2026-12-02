import { defineTable } from "convex/server";
import { v } from "convex/values";
import { whatsappTemplateStatusValidator } from "../whatsappTemplateLifecycle";
import {
  deletedTeamOrganizationsTable,
  teamExternalResourcesTable,
  teamDeletionJobsTable,
} from "../teamDeletion/schema";
import {
  whatsappTemplateParameterFormatValidator,
  whatsappTemplateHeaderFormatValidator,
  whatsappTemplateMediaMimeTypeValidator,
  whatsappTemplateMediaStatusValidator,
} from "./validators";

export const conversationLogsSchemaTables = {
  conversationLogs: defineTable({
    conversationId: v.id("conversations"),
    orgId: v.string(),
    action: v.union(
      // Conversation lifecycle
      v.literal("thread_created"),
      v.literal("broadcast_sent"),
      v.literal("reminder_sent"),
      v.literal("followup_sent"),
      v.literal("ai_enabled"),
      v.literal("ai_disabled"),
      v.literal("assignee_changed"),
      v.literal("escalation_raised"),
      v.literal("escalation_resolved"),
      // Tags
      v.literal("tag_added"),
      v.literal("tag_removed"),
      // Calendar / Booking
      v.literal("event_booked"),
      v.literal("event_updated"),
      v.literal("event_cancelled"),
      v.literal("event_deleted"),
      // Lead
      v.literal("lead_status_changed"),
      v.literal("user_details_changed"),
    ),
    // Who performed the action
    actorType: v.union(v.literal("user"), v.literal("ai"), v.literal("system")),
    actorName: v.optional(v.string()), // Display name (user name or agent name)
    actorUserId: v.optional(v.string()), // workosUserId if user
    actorAgentId: v.optional(v.id("agents")),
    // What changed (flexible metadata)
    metadata: v.optional(v.any()), // e.g. { tag: "VIP" }, { assigneeName: "John" }, { eventTitle: "Consultation" }
    performedAt: v.number(),
  })
    .index("by_conversationId_and_performedAt", [
      "conversationId",
      "performedAt",
    ])
    .index("by_actorAgentId_and_action_and_performedAt", [
      "actorAgentId",
      "action",
      "performedAt",
    ])
    .index("by_orgId_and_performedAt", ["orgId", "performedAt"]),
  whatsappTemplates: defineTable({
    orgId: v.string(),
    channelId: v.id("channels"),
    name: v.string(),
    language: v.string(),
    purpose: v.union(v.literal("broadcasting"), v.literal("follow_up")),
    category: v.union(v.literal("MARKETING"), v.literal("UTILITY")),
    parameterFormat: v.optional(whatsappTemplateParameterFormatValidator),
    components: v.any(),
    status: whatsappTemplateStatusValidator,
    error: v.optional(v.string()),
    metaTemplateId: v.optional(v.string()),
    statusUpdatedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_channelId", ["channelId"])
    .index("by_orgId_and_channelId", ["orgId", "channelId"])
    .index("by_channelId_and_name_and_language", [
      "channelId",
      "name",
      "language",
    ])
    .index("by_orgId_and_channelId_and_status", [
      "orgId",
      "channelId",
      "status",
    ])
    .index("by_channelId_and_metaTemplateId", ["channelId", "metaTemplateId"]),
  whatsappTemplateMediaAssets: defineTable({
    orgId: v.string(),
    channelId: v.id("channels"),
    templateId: v.id("whatsappTemplates"),
    templateName: v.string(),
    templateLanguage: v.string(),
    r2Key: v.string(),
    filename: v.string(),
    mimeType: whatsappTemplateMediaMimeTypeValidator,
    headerFormat: whatsappTemplateHeaderFormatValidator,
    mediaId: v.optional(v.string()),
    status: whatsappTemplateMediaStatusValidator,
    uploadedAt: v.optional(v.number()),
    retryCount: v.number(),
    lastError: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_templateId", ["templateId"])
    .index("by_channelId_and_templateName_and_templateLanguage", [
      "channelId",
      "templateName",
      "templateLanguage",
    ])
    .index("by_orgId", ["orgId"]),
  customerImports: defineTable({
    orgId: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("processing"),
      v.literal("completed"),
      v.literal("failed"),
    ),
    fileName: v.string(),
    totalRows: v.number(),
    processedRows: v.number(),
    failedRows: v.number(),
    skippedRows: v.number(),
    createdBy: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_orgId_and_status", ["orgId", "status"])
    .index("by_orgId_and_createdAt", ["orgId", "createdAt"]),
  customerImportJobs: defineTable({
    importId: v.optional(v.id("customerImports")),
    orgId: v.string(),
    agentId: v.optional(v.id("agents")),
    status: v.union(
      v.literal("pending"),
      v.literal("processing"),
      v.literal("completed"),
      v.literal("failed"),
    ),
    fileName: v.string(),
    totalRows: v.number(),
    processedRows: v.number(),
    failedRows: v.number(),
    skippedRows: v.number(),
    /** Maps our customer field key → CSV column header name */
    fieldMapping: v.record(v.string(), v.string()),
    /** Tags to apply to every imported customer */
    tags: v.array(v.string()),
    leadTemperature: v.optional(
      v.union(v.literal("Hot"), v.literal("Warm"), v.literal("Cold")),
    ),
    createdBy: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_importId", ["importId"])
    .index("by_orgId_and_status", ["orgId", "status"])
    .index("by_orgId_and_createdAt", ["orgId", "createdAt"]),
  customerImportRows: defineTable({
    jobId: v.id("customerImportJobs"),
    batchIndex: v.number(),
    /** Array of raw row objects (column header → cell value) */
    rows: v.array(v.record(v.string(), v.string())),
    status: v.union(
      v.literal("pending"),
      v.literal("processing"),
      v.literal("completed"),
      v.literal("failed"),
    ),
    processedCount: v.number(),
    failedCount: v.number(),
    skippedCount: v.number(),
    errorMessage: v.optional(v.string()),
    rowIssues: v.optional(
      v.array(
        v.object({
          rowNumber: v.number(),
          name: v.string(),
          reason: v.string(),
          type: v.union(v.literal("skipped"), v.literal("failed")),
        }),
      ),
    ),
  })
    .index("by_jobId", ["jobId"])
    .index("by_jobId_and_status", ["jobId", "status"]),
  teamDeletionJobs: teamDeletionJobsTable,
  teamExternalResources: teamExternalResourcesTable,
  deletedTeamOrganizations: deletedTeamOrganizationsTable,
};
