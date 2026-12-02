import { canViewConversation } from "../conversationVisibility";
import { v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { query } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { getAuthContext } from "../authUtils";
import { resolveChannelOrgId } from "../authUtils";
import { customerPhonePresentation } from "../../shared/customerPhonePresentation";

export const getSidebarDetailsForConversation = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const { orgId } = await getAuthContext(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (conv === null || !(await canViewConversation(ctx, conv))) {
      return null;
    }

    let customer: Doc<"customers"> | null = null;
    if (conv.customerId !== undefined) {
      const row = await ctx.db.get(conv.customerId);
      if (row !== null && row.orgId === orgId) {
        customer = row;
      }
    }

    const fromCustName = customer?.name?.trim();
    const fromConvName = conv.contactName?.trim();
    const name = fromCustName || fromConvName || "Unnamed customer";

    const phone = customer
      ? customerPhonePresentation(customer)
      : conv.service === "whatsapp"
        ? customerPhonePresentation({ contactAddress: conv.contactAddress })
        : null;

    const platformLabel =
      conv.service === "whatsapp"
        ? "WhatsApp"
        : conv.service === "instagram"
          ? "Instagram"
          : conv.service === "messenger"
            ? "Messenger"
            : conv.service === "avatar"
              ? "Avatar"
              : conv.service === "playground"
                ? "Playground"
                : conv.service;

    return {
      customerId: customer?._id ?? null,
      name,
      platformLabel,
      phone,
      email: customer?.email ?? null,
      tags: customer?.tags ?? [],
      leadTemperature: customer?.leadTemperature,
    };
  },
});

export const listForCurrentOrg = query({
  args: {
    paginationOpts: paginationOptsValidator,
    agentId: v.optional(v.id("agents")),
  },
  handler: async (ctx, args) => {
    const { orgId, userId } = await getAuthContext(ctx);
    const isPersonal = !orgId || orgId === "personal";

    // Scope by (userId + agentId) for personal, (orgId + agentId) for team.
    // When agentId is provided, use the compound index so the DB filters by
    // agent directly. Otherwise fall back to the scope-only index.
    let result;
    if (isPersonal && args.agentId !== undefined) {
      result = await ctx.db
        .query("customers")
        .withIndex("by_userId_and_agentId_and_lastSeenAt", (q) =>
          q.eq("userId", userId).eq("agentId", args.agentId!),
        )
        .order("desc")
        .paginate(args.paginationOpts);
    } else if (isPersonal) {
      result = await ctx.db
        .query("customers")
        .withIndex("by_orgId_and_lastSeenAt", (q) => q.eq("orgId", ""))
        .order("desc")
        .paginate(args.paginationOpts);
    } else if (args.agentId !== undefined) {
      result = await ctx.db
        .query("customers")
        .withIndex("by_orgId_and_agentId_and_lastSeenAt", (q) =>
          q.eq("orgId", orgId).eq("agentId", args.agentId!),
        )
        .order("desc")
        .paginate(args.paginationOpts);
    } else {
      result = await ctx.db
        .query("customers")
        .withIndex("by_orgId_and_lastSeenAt", (q) => q.eq("orgId", orgId))
        .order("desc")
        .paginate(args.paginationOpts);
    }

    return result;
  },
});

export const getById = query({
  args: { customerId: v.id("customers") },
  handler: async (ctx, args) => {
    const { orgId, userId } = await getAuthContext(ctx);
    const resolvedOrgId = resolveChannelOrgId(orgId, userId);
    const customer = await ctx.db.get(args.customerId);

    if (customer === null || customer.orgId !== resolvedOrgId) {
      return null;
    }
    let lastConversationId = customer.lastConversationId;
    let assignedUserId: string | undefined = undefined;
    let assignedAgentId: string | undefined = undefined;
    let assignedAgentName: string | undefined = undefined;
    let assignToAiAgent: boolean | undefined = undefined;

    if (customer.lastConversationId) {
      const conv = await ctx.db.get(customer.lastConversationId);
      if (conv && (await canViewConversation(ctx, conv))) {
        assignedUserId = conv.assignedUserId;
        assignedAgentId = conv.assignedAgentId;
        assignToAiAgent = conv.assignToAiAgent;
        if (conv.assignedAgentId) {
          const agent = await ctx.db.get(conv.assignedAgentId);
          if (agent) {
            assignedAgentName = agent.name;
          }
        }
      } else {
        lastConversationId = undefined;
      }
    }
    return {
      ...customer,
      lastConversationId,
      assignedUserId,
      assignedAgentId,
      assignedAgentName,
      assignToAiAgent,
    };
  },
});
