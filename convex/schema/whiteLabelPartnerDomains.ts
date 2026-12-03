import {
  autoDeescalationConfigValidator,
  autoDeescalationTimersTable,
} from "../autoDeescalationSchema";
import {
  inboundReplyCoordinatorsTable,
  inboundReplyInputsTable,
  inboundReplyRunsTable,
  inboundReplyToolCallsTable,
} from "../inboundReplySchema";
import { defineTable } from "convex/server";
import { v } from "convex/values";
import { telegramNotificationKindsValidator } from "../telegramNotifications/kinds";
import {
  workflowLayoutOrientationValidator,
  workflowNodeKindValidator,
} from "../workflowValidators";
import {
  workflowTemplateUsageTable,
  workflowTemplateUsageTotalsTable,
} from "../workflowTemplateUsageSchema";
import {
  workflowFollowUpAutomationConfigValidator,
  workflowReminderAutomationConfigValidator,
} from "../workflowAutomationValidators";
import {
  workflowAutomationCostTotalsTable,
  workflowAutomationRunsTable,
  workflowAutomationOperationsTable,
  workflowFollowUpTimersTable,
} from "../workflowAutomationSchema";
import {
  whiteLabelDomainStatusValidator,
  whiteLabelCustomHostnameSetupStateValidator,
} from "./validators";

export const whiteLabelPartnerDomainsSchemaTables = {
  whiteLabelPartnerDomains: defineTable({
    partnerId: v.id("whiteLabelPartners"),
    hostname: v.string(),
    cloudflareHostnameId: v.optional(v.string()),
    dnsTarget: v.optional(v.string()),
    status: whiteLabelDomainStatusValidator,
    validationError: v.optional(v.string()),
    setupState: v.optional(whiteLabelCustomHostnameSetupStateValidator),
    ownershipRecordName: v.optional(v.string()),
    ownershipRecordType: v.optional(v.literal("TXT")),
    ownershipRecordValue: v.optional(v.string()),
    delegatedDcvRecordName: v.optional(v.string()),
    delegatedDcvRecordTarget: v.optional(v.string()),
    hostnameStatus: v.optional(v.string()),
    certificateStatus: v.optional(v.string()),
    pollGeneration: v.optional(v.number()),
    pollAttempt: v.optional(v.number()),
    lastCheckedAt: v.optional(v.number()),
    ownershipConfirmedAt: v.optional(v.number()),
    dcvConfirmedAt: v.optional(v.number()),
    cutoverConfirmedAt: v.optional(v.number()),
    connectedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_partnerId", ["partnerId"])
    .index("by_hostname", ["hostname"]),
  whiteLabelPartnerUsageTotals: defineTable({
    partnerId: v.id("whiteLabelPartners"),
    totalTokens: v.number(),
    totalCostUsd: v.number(),
    requestCount: v.number(),
    updatedAt: v.number(),
  }).index("by_partnerId", ["partnerId"]),
  autoDeescalationTimers: autoDeescalationTimersTable,
  inboundReplyCoordinators: inboundReplyCoordinatorsTable,
  inboundReplyInputs: inboundReplyInputsTable,
  inboundReplyRuns: inboundReplyRunsTable,
  inboundReplyToolCalls: inboundReplyToolCallsTable,
  agents: defineTable({
    name: v.string(),
    provider: v.union(
      v.literal("google"),
      v.literal("openrouter"),
      v.literal("ilmu"),
    ),
    model: v.string(),
    systemPrompt: v.string(),
    templateKey: v.union(
      v.literal("blank"),
      v.literal("sales"),
      v.literal("productSales"),
      v.literal("support"),
    ),
    businessName: v.optional(v.string()),
    businessDescription: v.optional(v.string()),
    goal: v.optional(v.union(v.literal("support"), v.literal("bookService"))),
    websiteUrls: v.optional(v.array(v.string())),
    contacts: v.optional(v.string()),
    fileSize: v.number(),
    userId: v.string(),
    orgId: v.string(),
    autoDeescalation: v.optional(autoDeescalationConfigValidator),
    autoResume: v.optional(autoDeescalationConfigValidator),
    messageWaitSeconds: v.optional(v.number()),
    escalationEnabled: v.optional(v.boolean()),
    escalationMessage: v.optional(v.string()),
    responseLength: v.optional(
      v.union(v.literal("brief"), v.literal("standard"), v.literal("detailed")),
    ),
    emojiUse: v.optional(
      v.union(
        v.literal("never"),
        v.literal("occasional"),
        v.literal("frequent"),
      ),
    ),
    formality: v.optional(
      v.union(
        v.literal("casual"),
        v.literal("conversational"),
        v.literal("professional"),
      ),
    ),
    humorLevel: v.optional(
      v.union(v.literal("none"), v.literal("light"), v.literal("playful")),
    ),
    telegramNotificationKinds: v.optional(telegramNotificationKindsValidator),
    instructionsUpdatedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_orgId", ["orgId"])
    .index("by_userId_and_orgId", ["userId", "orgId"]),
  workflows: defineTable({
    humanEscalationEnabled: v.optional(v.boolean()),
    agentId: v.id("agents"),
    orgId: v.string(),
    userId: v.string(),
    name: v.string(),
    layoutOrientation: v.optional(workflowLayoutOrientationValidator),
    reminderAutomation: v.optional(workflowReminderAutomationConfigValidator),
    followUpAutomation: v.optional(workflowFollowUpAutomationConfigValidator),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_agentId", ["agentId"])
    .index("by_orgId", ["orgId"])
    .index("by_userId_and_orgId", ["userId", "orgId"]),
  workflowAutomationRuns: workflowAutomationRunsTable,
  workflowAutomationCostTotals: workflowAutomationCostTotalsTable,
  workflowAutomationOperations: workflowAutomationOperationsTable,
  workflowFollowUpTimers: workflowFollowUpTimersTable,
  workflowTemplateUsage: workflowTemplateUsageTable,
  workflowTemplateUsageTotals: workflowTemplateUsageTotalsTable,
  workflowNodes: defineTable({
    workflowId: v.id("workflows"),
    kind: workflowNodeKindValidator,
    title: v.string(),
    description: v.optional(v.string()),
    escalationMessageEnabled: v.optional(v.boolean()),
    escalationMessageMode: v.optional(
      v.union(v.literal("ai"), v.literal("manual")),
    ),
    escalationMessage: v.optional(v.string()),
    escalationKeywordsEnabled: v.optional(v.boolean()),
    escalationKeywords: v.optional(v.array(v.string())),
    notes: v.optional(v.string()),
    allowedAppointmentServiceIds: v.optional(
      v.array(v.id("appointmentServices")),
    ),
    isReady: v.optional(v.boolean()),
    readinessIssueCount: v.optional(v.number()),
    positionX: v.number(),
    positionY: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_workflowId", ["workflowId"]),
  workflowEdges: defineTable({
    workflowId: v.id("workflows"),
    sourceNodeId: v.id("workflowNodes"),
    targetNodeId: v.id("workflowNodes"),
    label: v.optional(v.string()),
    detail: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_workflowId", ["workflowId"])
    .index("by_workflowId_and_sourceNodeId", ["workflowId", "sourceNodeId"])
    .index("by_workflowId_and_targetNodeId", ["workflowId", "targetNodeId"]),
  textEntries: defineTable({
    agentId: v.id("agents"),
    title: v.string(),
    content: v.string(),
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
};
