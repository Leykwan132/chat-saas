import { defineTable } from "convex/server";
import { v } from "convex/values";
import {
  whiteLabelPlanKeyValidator,
  whiteLabelPartnerStatusValidator,
  whiteLabelPartnerAccessStatusValidator,
  whiteLabelOrganizationStatusValidator,
  whiteLabelCreditLedgerEventValidator,
} from "./validators";

export const contactRequestsSchemaTables = {
  contactRequests: defineTable({
    intent: v.union(
      v.literal("enterprise"),
      v.literal("support"),
      v.literal("demo"),
      v.literal("early_user"),
    ),
    email: v.string(),
    status: v.union(
      v.literal("new"),
      v.literal("reviewed"),
      v.literal("closed"),
      v.literal("unread"),
      v.literal("seen"),
      v.literal("replied"),
    ),
    supportDescription: v.optional(v.string()),
    companyName: v.optional(v.string()),
    contactNumber: v.optional(v.string()),
    contactName: v.optional(v.string()),
    company: v.optional(v.string()),
    industry: v.optional(v.string()),
    numberOfUsers: v.optional(v.string()),
    additionalDetails: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_intent", ["intent"])
    .index("by_status", ["status"])
    .index("by_createdAt", ["createdAt"]),
  adminSessions: defineTable({
    token: v.string(),
    email: v.string(),
    expiresAt: v.number(),
    createdAt: v.number(),
  }).index("by_token", ["token"]),
  whiteLabelPartners: defineTable({
    controlTeamId: v.optional(v.id("teams")),
    name: v.string(),
    pageTitle: v.optional(v.string()),
    logoStorageId: v.optional(v.id("_storage")),
    status: whiteLabelPartnerStatusValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_controlTeamId", ["controlTeamId"])
    .index("by_status", ["status"]),
  whiteLabelPartnerAccess: defineTable({
    partnerId: v.id("whiteLabelPartners"),
    email: v.optional(v.string()),
    workosUserId: v.optional(v.string()),
    role: v.literal("owner"),
    status: whiteLabelPartnerAccessStatusValidator,
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_partnerId", ["partnerId"])
    .index("by_workosUserId", ["workosUserId"])
    .index("by_workosUserId_and_status", ["workosUserId", "status"])
    .index("by_email_and_status", ["email", "status"])
    .index("by_partnerId_and_workosUserId", ["partnerId", "workosUserId"]),
  whiteLabelPartnerOrganizations: defineTable({
    memberAssignedChatsOnly: v.optional(v.boolean()),
    partnerId: v.id("whiteLabelPartners"),
    teamId: v.id("teams"),
    status: whiteLabelOrganizationStatusValidator,
    createdByUserId: v.id("users"),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_partnerId_and_status", ["partnerId", "status"])
    .index("by_teamId", ["teamId"])
    .index("by_partnerId_and_teamId", ["partnerId", "teamId"]),
  whiteLabelPartnerOrganizationAccounts: defineTable({
    interfaceMode: v.optional(v.union(v.literal("normal"), v.literal("focus"))),
    partnerOrganizationId: v.id("whiteLabelPartnerOrganizations"),
    workosUserId: v.string(),
    workosOrganizationMembershipId: v.string(),
    email: v.string(),
    role: v.union(v.literal("owner"), v.literal("admin"), v.literal("member")),
    status: v.literal("active"),
    passwordResetAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_partnerOrganizationId", ["partnerOrganizationId"])
    .index("by_workosUserId", ["workosUserId"])
    .index("by_partnerOrganizationId_and_workosUserId", [
      "partnerOrganizationId",
      "workosUserId",
    ]),
  whiteLabelPartnerCustomerCredentials: defineTable({
    partnerOrganizationId: v.id("whiteLabelPartnerOrganizations"),
    workosUserId: v.string(),
    ciphertext: v.string(),
    initializationVector: v.string(),
    authenticationTag: v.string(),
    keyVersion: v.literal("v1"),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_partnerOrganizationId_and_workosUserId", [
    "partnerOrganizationId",
    "workosUserId",
  ]),
  whiteLabelPartnerOrganizationPlans: defineTable({
    partnerOrganizationId: v.id("whiteLabelPartnerOrganizations"),
    activePlanKey: whiteLabelPlanKeyValidator,
    creditPlanKey: whiteLabelPlanKeyValidator,
    pendingCreditPlanKey: v.optional(whiteLabelPlanKeyValidator),
    pendingCreditPlanEffectiveAt: v.optional(v.number()),
    maxAgents: v.optional(v.number()),
    monthlyCredits: v.optional(v.number()),
    pendingMaxAgents: v.optional(v.number()),
    pendingMaxAgentsEffectiveAt: v.optional(v.number()),
    pendingMonthlyCredits: v.optional(v.number()),
    pendingMonthlyCreditsEffectiveAt: v.optional(v.number()),
    modelId: v.optional(v.string()),
    updatedByUserId: v.id("users"),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_partnerOrganizationId", ["partnerOrganizationId"]),
  whiteLabelPartnerOrganizationPlanAssignments: defineTable({
    partnerOrganizationId: v.id("whiteLabelPartnerOrganizations"),
    planKey: whiteLabelPlanKeyValidator,
    appliesAt: v.number(),
    assignedByUserId: v.id("users"),
    createdAt: v.number(),
  }).index("by_partnerOrganizationId_and_createdAt", [
    "partnerOrganizationId",
    "createdAt",
  ]),
  whiteLabelPartnerOrganizationCreditPeriods: defineTable({
    partnerOrganizationId: v.id("whiteLabelPartnerOrganizations"),
    planKey: whiteLabelPlanKeyValidator,
    periodStart: v.number(),
    periodEnd: v.number(),
    grantedCredits: v.number(),
    usedCredits: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_partnerOrganizationId_and_periodStart", [
    "partnerOrganizationId",
    "periodStart",
  ]),
  whiteLabelPartnerOrganizationCreditGrants: defineTable({
    partnerOrganizationId: v.id("whiteLabelPartnerOrganizations"),
    grantedCredits: v.number(),
    usedCredits: v.number(),
    grantedByUserId: v.id("users"),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_partnerOrganizationId_and_createdAt", [
    "partnerOrganizationId",
    "createdAt",
  ]),
  whiteLabelPartnerOrganizationCreditBalances: defineTable({
    partnerOrganizationId: v.id("whiteLabelPartnerOrganizations"),
    manualGrantedCredits: v.number(),
    manualUsedCredits: v.number(),
    grantCount: v.number(),
    lastGrantAt: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_partnerOrganizationId", ["partnerOrganizationId"]),
  whiteLabelPartnerOrganizationCreditLedger: defineTable({
    partnerOrganizationId: v.id("whiteLabelPartnerOrganizations"),
    event: whiteLabelCreditLedgerEventValidator,
    credits: v.number(),
    actorUserId: v.optional(v.id("users")),
    createdAt: v.number(),
  }).index("by_partnerOrganizationId_and_createdAt", [
    "partnerOrganizationId",
    "createdAt",
  ]),
};
