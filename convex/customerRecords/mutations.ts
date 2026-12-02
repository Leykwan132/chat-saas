import { canViewConversation } from "../conversationVisibility";
import { v } from "convex/values";
import { mutation } from "../triggers";
import { getAuthContext } from "../authUtils";
import { resolveChannelOrgId } from "../authUtils";
import { getCustomerAgentForCurrentWorkspace } from "../customerAgentScope";
import { logConversationEvent } from "../conversationLogs";
import { customerSearchText } from "../customerSearch";
import { markConversationAnalyticsDirty } from "../analyticsDirtyRequest";
import { customerTagWorkspaceKey } from "../customerTags";
import { ensureCustomerTags } from "../customerTags";
import { assertNotLeadTemperatureTag } from "./broadcast";

export const addManually = mutation({
  args: {
    agentId: v.id("agents"),
    name: v.string(),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    customFields: v.optional(v.record(v.string(), v.string())),
    tags: v.optional(v.array(v.string())),
    leadTemperature: v.optional(
      v.union(v.literal("Hot"), v.literal("Warm"), v.literal("Cold")),
    ),
  },
  handler: async (ctx, args) => {
    const { orgId, userId } = await getAuthContext(ctx);
    const resolvedOrgId = resolveChannelOrgId(orgId, userId);
    const agent = await getCustomerAgentForCurrentWorkspace(ctx, args.agentId);
    if (agent === null) {
      throw new Error("Agent not found");
    }
    const name = args.name.trim();
    if (!name) {
      throw new Error("Customer name is required");
    }
    const now = Date.now();
    const tags = (args.tags ?? []).map((tag) => tag.trim()).filter(Boolean);
    const email = args.email?.trim() || undefined;
    const phone = args.phone?.trim() || undefined;
    for (const tag of tags) {
      assertNotLeadTemperatureTag(tag);
    }
    await ensureCustomerTags(
      ctx.db,
      customerTagWorkspaceKey(resolvedOrgId, userId),
      tags,
    );
    return await ctx.db.insert("customers", {
      orgId: resolvedOrgId,
      userId,
      agentId: agent._id,
      service: "manual",
      contactAddress: "",
      name,
      email,
      phone,
      searchText: customerSearchText({
        name,
        email,
        phone,
        contactAddress: "",
      }),
      tags,
      leadTemperature: args.leadTemperature,
      source: "manual",
      firstSeenAt: now,
      lastSeenAt: now,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    customerId: v.id("customers"),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
    notes: v.optional(v.string()),
    leadTemperature: v.optional(
      v.union(v.literal("Hot"), v.literal("Warm"), v.literal("Cold"), v.null()),
    ),
    conversationId: v.optional(v.id("conversations")),
    customFields: v.optional(v.record(v.string(), v.string())),
  },
  handler: async (ctx, args) => {
    const { orgId, userId } = await getAuthContext(ctx);
    const resolvedOrgId = resolveChannelOrgId(orgId, userId);
    const customer = await ctx.db.get(args.customerId);
    if (customer === null || customer.orgId !== resolvedOrgId) {
      throw new Error("Customer not found");
    }
    if (args.conversationId !== undefined) {
      const conversation = await ctx.db.get(args.conversationId);
      if (
        conversation === null ||
        conversation.customerId !== args.customerId ||
        !(await canViewConversation(ctx, conversation))
      ) {
        throw new Error("Conversation not found");
      }
    }
    const patch: Record<string, unknown> = { updatedAt: Date.now() };
    const changes: Record<string, { from: string | null; to: string | null }> =
      {};

    if (args.name !== undefined) {
      const trimmedName = args.name.trim();
      const currentName = customer.name?.trim() ?? "";
      if (trimmedName !== currentName) {
        changes.name = {
          from: customer.name ?? null,
          to: trimmedName || null,
        };
        patch.name = trimmedName || undefined;
      }
    }

    if (args.email !== undefined) {
      const trimmedEmail = args.email.trim();
      const currentEmail = customer.email?.trim() ?? "";
      if (trimmedEmail !== currentEmail) {
        changes.email = {
          from: customer.email ?? null,
          to: trimmedEmail || null,
        };
        patch.email = trimmedEmail || undefined;
      }
    }

    if (args.phone !== undefined) {
      const trimmedPhone = args.phone.trim();
      const currentPhone = customer.phone?.trim() ?? "";
      if (trimmedPhone !== currentPhone) {
        changes.phone = {
          from: customer.phone ?? null,
          to: trimmedPhone || null,
        };
        patch.phone = trimmedPhone || undefined;
      }
    }

    if (args.tags !== undefined) {
      for (const tag of args.tags) {
        assertNotLeadTemperatureTag(tag);
      }
      const tags = args.tags.map((tag) => tag.trim()).filter(Boolean);
      patch.tags = tags;
      await ensureCustomerTags(
        ctx.db,
        customerTagWorkspaceKey(resolvedOrgId, userId),
        tags,
      );
    }
    if (args.notes !== undefined) patch.notes = args.notes;
    if (args.leadTemperature !== undefined) {
      patch.leadTemperature =
        args.leadTemperature === null ? undefined : args.leadTemperature;
    }
    if (args.customFields !== undefined) {
      patch.customFields = args.customFields;
    }
    if (
      args.name !== undefined ||
      args.email !== undefined ||
      args.phone !== undefined
    ) {
      patch.searchText = customerSearchText({
        name:
          args.name === undefined
            ? customer.name
            : args.name.trim() || undefined,
        email:
          args.email === undefined
            ? customer.email
            : args.email.trim() || undefined,
        phone:
          args.phone === undefined
            ? customer.phone
            : args.phone.trim() || undefined,
        contactAddress: customer.contactAddress,
      });
    }
    await ctx.db.patch(args.customerId, patch);

    // Get conversationId for logging if not provided
    let conversationId = args.conversationId;
    if (
      (Object.keys(changes).length > 0 ||
        (args.leadTemperature !== undefined &&
          args.leadTemperature !== customer.leadTemperature)) &&
      !conversationId
    ) {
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
      if (Object.keys(changes).length > 0) {
        await logConversationEvent(ctx, {
          conversationId,
          action: "user_details_changed",
          metadata: {
            changes,
          },
        });
      }

      if (
        args.leadTemperature !== undefined &&
        args.leadTemperature !== customer.leadTemperature
      ) {
        await logConversationEvent(ctx, {
          conversationId,
          action: "lead_status_changed",
          metadata: {
            from: customer.leadTemperature ?? null,
            to: args.leadTemperature ?? null,
          },
        });
      }
      if (
        args.leadTemperature !== undefined &&
        args.leadTemperature !== customer.leadTemperature
      ) {
        await markConversationAnalyticsDirty(ctx, { conversationId });
      }
    }
  },
});
