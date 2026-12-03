import { pushNotificationTables } from "../pushNotifications/schema";
import { integrationTables } from "../integrations/schema";
import { defineTable } from "convex/server";
import { v } from "convex/values";
import { teamDeletionStatusValidator } from "../teamDeletion/schema";

export const usersSchemaTables = {
  ...pushNotificationTables,
  ...integrationTables,
  users: defineTable({
    workosUserId: v.string(),
    email: v.string(),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    profilePictureUrl: v.optional(v.string()),
    lastActiveAt: v.optional(v.number()),
    stripeCustomerId: v.optional(v.string()),
    stripeSubscriptionId: v.optional(v.string()),
    stripePriceId: v.optional(v.string()),
    stripeSubscriptionStatus: v.optional(v.string()),
    stripeSubscriptionCurrentPeriodEnd: v.optional(v.number()),
    onboarded: v.optional(v.boolean()),
    onboardingAnswers: v.optional(
      v.object({
        role: v.string(),
        useCase: v.array(v.string()),
        channels: v.array(v.string()),
      }),
    ),
    activeTeamId: v.optional(v.id("teams")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_workosUserId", ["workosUserId"])
    .index("by_email", ["email"])
    .index("by_activeTeamId", ["activeTeamId"]),
  teams: defineTable({
    type: v.union(v.literal("personal"), v.literal("organizational")),
    name: v.string(),
    ownerId: v.optional(v.id("users")),
    workosOrgId: v.optional(v.string()),
    stripeSubscriptionId: v.optional(v.string()),
    deletionStatus: v.optional(teamDeletionStatusValidator),
    deletionStartedAt: v.optional(v.number()),
    industry: v.optional(v.string()),
    companySize: v.optional(v.string()),
    domain: v.optional(v.string()),
    timeZone: v.optional(v.string()),
    memberFeatureAccess: v.optional(
      v.object({
        agents: v.union(
          v.literal("none"),
          v.literal("view"),
          v.literal("edit"),
        ),
        chats: v.union(v.literal("none"), v.literal("view"), v.literal("edit")),
        team: v.union(v.literal("none"), v.literal("view"), v.literal("edit")),
        invitations: v.union(
          v.literal("none"),
          v.literal("view"),
          v.literal("edit"),
        ),
        billing: v.union(
          v.literal("none"),
          v.literal("view"),
          v.literal("edit"),
        ),
      }),
    ),
    adminFeatureAccess: v.optional(
      v.object({
        agents: v.union(
          v.literal("none"),
          v.literal("view"),
          v.literal("edit"),
        ),
        chats: v.union(v.literal("none"), v.literal("view"), v.literal("edit")),
        team: v.union(v.literal("none"), v.literal("view"), v.literal("edit")),
        invitations: v.union(
          v.literal("none"),
          v.literal("view"),
          v.literal("edit"),
        ),
        billing: v.union(
          v.literal("none"),
          v.literal("view"),
          v.literal("edit"),
        ),
      }),
    ),
    ownerFeatureAccess: v.optional(
      v.object({
        agents: v.union(
          v.literal("none"),
          v.literal("view"),
          v.literal("edit"),
        ),
        chats: v.union(v.literal("none"), v.literal("view"), v.literal("edit")),
        team: v.union(v.literal("none"), v.literal("view"), v.literal("edit")),
        invitations: v.union(
          v.literal("none"),
          v.literal("view"),
          v.literal("edit"),
        ),
        billing: v.union(
          v.literal("none"),
          v.literal("view"),
          v.literal("edit"),
        ),
      }),
    ),
    memberAccessSlugs: v.optional(v.array(v.string())),
    ownerPermissions: v.optional(v.array(v.string())),
    adminPermissions: v.optional(v.array(v.string())),
    memberPermissions: v.optional(v.array(v.string())),
    customFields: v.optional(
      v.array(
        v.object({
          key: v.string(),
          label: v.string(),
        }),
      ),
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_ownerId", ["ownerId"])
    .index("by_workosOrgId", ["workosOrgId"])
    .index("by_ownerId_and_type", ["ownerId", "type"]),
  teamMemberships: defineTable({
    teamId: v.id("teams"),
    userId: v.id("users"),
    role: v.union(v.literal("owner"), v.literal("admin"), v.literal("member")),
    createdAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_teamId", ["teamId"])
    .index("by_userId_and_role", ["userId", "role"])
    .index("by_userId_and_teamId", ["userId", "teamId"]),
  workspaceSetupChecklistStates: defineTable({
    userId: v.id("users"),
    orgId: v.string(),
    introShownAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId_and_orgId", ["userId", "orgId"])
    .index("by_orgId", ["orgId"]),
  teamInvitationRecords: defineTable({
    workosInvitationId: v.string(),
    email: v.string(),
    workosOrgId: v.optional(v.string()),
    state: v.union(
      v.literal("pending"),
      v.literal("accepted"),
      v.literal("expired"),
      v.literal("revoked"),
    ),
    roleSlug: v.optional(v.string()),
    inviterWorkosUserId: v.optional(v.string()),
    acceptedWorkosUserId: v.optional(v.string()),
    acceptedAt: v.optional(v.number()),
    revokedAt: v.optional(v.number()),
    expiresAt: v.optional(v.number()),
    workosCreatedAt: v.string(),
    workosUpdatedAt: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_workosInvitationId", ["workosInvitationId"])
    .index("by_workosOrgId", ["workosOrgId"])
    .index("by_email", ["email"])
    .index("by_email_and_state", ["email", "state"]),
  processedEvents: defineTable({
    eventId: v.string(),
    processedAt: v.number(),
  }).index("by_eventId", ["eventId"]),
};
