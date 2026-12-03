import {
  assertPartnerConversationPermission,
  canViewConversation,
} from "../conversationVisibility";
import { Permission } from "../../shared/permissions";
import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { v } from "convex/values";
import { query } from "../_generated/server";
import { internalMutation } from "../triggers";
import { mutation } from "../triggers";
import { getAuthContext } from "../authUtils";
import { resolveChannelOrgId } from "../authUtils";
import { logConversationEvent } from "../conversationLogs";
import { markConversationAnalyticsDirty } from "../analyticsDirtyRequest";
import { customerTagWorkspaceKey } from "../customerTags";
import { ensureCustomerTags } from "../customerTags";
import { assertNotLeadTemperatureTag } from "./broadcast";

async function assertCustomerTagConversation(
  ctx: MutationCtx,
  customerId: Id<"customers">,
  conversationId?: Id<"conversations">,
) {
  if (conversationId === undefined) return;
  const conversation = await ctx.db.get(conversationId);
  if (
    conversation === null ||
    conversation.customerId !== customerId ||
    !(await canViewConversation(ctx, conversation))
  ) {
    throw new Error("Conversation not found");
  }
  await assertPartnerConversationPermission(ctx, Permission.CHATS_TAG);
}

export const addCustomerTag = mutation({
  args: {
    customerId: v.id("customers"),
    tag: v.string(),
    conversationId: v.optional(v.id("conversations")),
  },
  handler: async (ctx, args) => {
    const { orgId, userId } = await getAuthContext(ctx);
    const resolvedOrgId = resolveChannelOrgId(orgId, userId);
    const customer = await ctx.db.get(args.customerId);
    if (customer === null || customer.orgId !== resolvedOrgId) {
      throw new Error("Customer not found");
    }
    await assertCustomerTagConversation(
      ctx,
      args.customerId,
      args.conversationId,
    );
    const normalized = args.tag.trim();
    if (normalized.length === 0) {
      throw new Error("Tag cannot be empty");
    }
    assertNotLeadTemperatureTag(normalized);
    const current = customer.tags ?? [];
    if (current.includes(normalized)) {
      return;
    }
    await ensureCustomerTags(
      ctx.db,
      customerTagWorkspaceKey(resolvedOrgId, userId),
      [normalized],
    );
    await ctx.db.patch(args.customerId, {
      tags: [...current, normalized],
      updatedAt: Date.now(),
    });

    let conversationId = args.conversationId;
    if (!conversationId) {
      const conv = await ctx.db
        .query("conversations")
        .withIndex("by_customerId", (q) => q.eq("customerId", args.customerId))
        .first();
      conversationId =
        conv !== null && (await canViewConversation(ctx, conv))
          ? conv._id
          : undefined;
    }
    if (conversationId) {
      await logConversationEvent(ctx, {
        conversationId,
        action: "tag_added",
        metadata: { tag: normalized },
      });
    }
  },
});

export const removeCustomerTag = mutation({
  args: {
    customerId: v.id("customers"),
    tag: v.string(),
    conversationId: v.optional(v.id("conversations")),
  },
  handler: async (ctx, args) => {
    const { orgId, userId } = await getAuthContext(ctx);
    const resolvedOrgId = resolveChannelOrgId(orgId, userId);
    const customer = await ctx.db.get(args.customerId);
    if (customer === null || customer.orgId !== resolvedOrgId) {
      throw new Error("Customer not found");
    }
    await assertCustomerTagConversation(
      ctx,
      args.customerId,
      args.conversationId,
    );
    const current = customer.tags ?? [];
    await ctx.db.patch(args.customerId, {
      tags: current.filter((t) => t !== args.tag),
      updatedAt: Date.now(),
    });

    let conversationId = args.conversationId;
    if (!conversationId) {
      const conv = await ctx.db
        .query("conversations")
        .withIndex("by_customerId", (q) => q.eq("customerId", args.customerId))
        .first();
      conversationId =
        conv !== null && (await canViewConversation(ctx, conv))
          ? conv._id
          : undefined;
    }
    if (conversationId) {
      await logConversationEvent(ctx, {
        conversationId,
        action: "tag_removed",
        metadata: { tag: args.tag },
      });
    }
  },
});

export const LEAD_TEMPERATURE_TAGS = ["Hot", "Warm", "Cold"] as const;

export type LeadTemperature = (typeof LEAD_TEMPERATURE_TAGS)[number];

export const internalSetLeadTemperature = internalMutation({
  args: {
    customerId: v.id("customers"),
    temperature: v.union(
      v.literal("Hot"),
      v.literal("Warm"),
      v.literal("Cold"),
    ),
  },
  handler: async (ctx, args) => {
    const customer = await ctx.db.get(args.customerId);
    if (!customer) return;
    // Remove any existing lead temperature tags.
    const filtered = (customer.tags ?? []).filter(
      (t) => !(LEAD_TEMPERATURE_TAGS as readonly string[]).includes(t),
    );
    await ctx.db.patch(args.customerId, {
      leadTemperature: args.temperature,
      tags: filtered,
      updatedAt: Date.now(),
    });
    if (customer.lastConversationId !== undefined) {
      if (customer.leadTemperature !== args.temperature) {
        await logConversationEvent(ctx, {
          conversationId: customer.lastConversationId,
          action: "lead_status_changed",
          metadata: {
            from: customer.leadTemperature ?? null,
            to: args.temperature,
            source: "ai_sync_labeling",
          },
        });
      }
      if (customer.leadTemperature !== args.temperature) {
        await markConversationAnalyticsDirty(ctx, {
          conversationId: customer.lastConversationId,
        });
      }
    }
  },
});

export const backfillLeadTemperature = mutation({
  args: {},
  handler: async (ctx) => {
    const customers = await ctx.db.query("customers").collect();
    let updatedCount = 0;
    for (const customer of customers) {
      const tags = customer.tags ?? [];
      const tempTag = tags.find((t) =>
        (LEAD_TEMPERATURE_TAGS as readonly string[]).includes(t),
      ) as LeadTemperature | undefined;

      if (tempTag || customer.leadTemperature === undefined) {
        const newTemp = tempTag || customer.leadTemperature;
        const filteredTags = tags.filter(
          (t) => !(LEAD_TEMPERATURE_TAGS as readonly string[]).includes(t),
        );

        if (
          newTemp !== customer.leadTemperature ||
          filteredTags.length !== tags.length
        ) {
          await ctx.db.patch(customer._id, {
            leadTemperature: newTemp,
            tags: filteredTags,
            updatedAt: Date.now(),
          });
          updatedCount++;
        }
      }
    }
    return { processed: customers.length, updated: updatedCount };
  },
});

export const countForCurrentOrg = query({
  args: {},
  handler: async (ctx) => {
    const { orgId, userId } = await getAuthContext(ctx);
    const resolvedOrgId = resolveChannelOrgId(orgId, userId);
    const customers = await ctx.db
      .query("customers")
      .withIndex("by_orgId_and_lastSeenAt", (q) => q.eq("orgId", resolvedOrgId))
      .collect();
    return customers.length;
  },
});
