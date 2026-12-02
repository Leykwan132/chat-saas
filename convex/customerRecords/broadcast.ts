import { v } from "convex/values";
import { query } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import type { Id } from "../_generated/dataModel";
import { getAuthContext } from "../authUtils";
import { resolveChannelOrgId } from "../authUtils";
import { getCustomerAgentForCurrentWorkspace } from "../customerAgentScope";
import { customerRecipientLabel } from "../customerRecipientPresentation";

export const customerServiceValidator = v.union(
  v.literal("whatsapp"),
  v.literal("instagram"),
  v.literal("messenger"),
  v.literal("web"),
  v.literal("avatar"),
  v.literal("manual"),
);

export const channelServiceValidator = v.union(
  v.literal("whatsapp"),
  v.literal("instagram"),
  v.literal("messenger"),
  v.literal("web"),
  v.literal("avatar"),
);

export function assertNotLeadTemperatureTag(tag: string) {
  const normalized = tag.trim().toLowerCase();
  if (["hot", "warm", "cold"].includes(normalized)) {
    throw new Error(
      `Tag name "${tag}" is reserved for lead temperature status.`,
    );
  }
}

export const listForAgentBroadcast = query({
  args: { agentId: v.id("agents") },
  handler: async (ctx, args) => {
    const { orgId, userId } = await getAuthContext(ctx);
    const resolvedOrgId = resolveChannelOrgId(orgId, userId);

    const agent = await getCustomerAgentForCurrentWorkspace(ctx, args.agentId);
    if (agent === null) {
      throw new Error("Agent not found");
    }

    const rows = await ctx.db
      .query("customers")
      .withIndex("by_orgId_and_lastSeenAt", (q) => q.eq("orgId", resolvedOrgId))
      .order("desc")
      .collect();

    const out: Array<{
      customerId: Id<"customers">;
      name: string | undefined;
      phone: string;
      recipientLabel: string;
      tags: string[];
      leadTemperature: "Hot" | "Warm" | "Cold" | undefined;
      service: Doc<"customers">["service"];
      email: string | undefined;
      assignedUserId: string | undefined;
      assignToAiAgent: boolean | undefined;
      assignedAgentName: string | undefined;
    }> = [];

    for (const cust of rows) {
      const recipientLabel = customerRecipientLabel(cust);
      if (!recipientLabel) {
        continue;
      }
      const phone =
        cust.phone?.trim() ||
        (cust.whatsappUserId ? "" : cust.contactAddress.trim());

      let assignedUserId: string | undefined = undefined;
      let assignToAiAgent: boolean | undefined = undefined;
      let assignedAgentName: string | undefined = undefined;

      if (cust.lastConversationId !== undefined) {
        const conv = await ctx.db.get(cust.lastConversationId);
        if (conv !== null && conv.orgId === orgId) {
          assignedUserId = conv.assignedUserId;
          assignToAiAgent = conv.assignToAiAgent;
          if (conv.assignedAgentId !== undefined) {
            const assignedAgent = await ctx.db.get(conv.assignedAgentId);
            if (assignedAgent !== null) {
              assignedAgentName = assignedAgent.name;
            }
          }
        }
      }

      out.push({
        customerId: cust._id,
        name: cust.name?.trim() || undefined,
        phone,
        recipientLabel,
        tags: cust.tags ?? [],
        leadTemperature: cust.leadTemperature,
        service: cust.service,
        email: cust.email?.trim() || undefined,
        assignedUserId,
        assignToAiAgent,
        assignedAgentName,
      });
    }

    out.sort((a, b) =>
      (a.name ?? a.recipientLabel).localeCompare(
        b.name ?? b.recipientLabel,
        undefined,
        {
          sensitivity: "base",
        },
      ),
    );
    return out;
  },
});

export const listWhatsAppBroadcastCandidates = query({
  args: { channelId: v.id("channels") },
  handler: async (ctx, args) => {
    const { orgId, userId } = await getAuthContext(ctx);
    const resolvedOrgId = resolveChannelOrgId(orgId, userId);
    const channel = await ctx.db.get(args.channelId);
    if (
      channel === null ||
      channel.orgId !== resolvedOrgId ||
      channel.service !== "whatsapp"
    ) {
      throw new Error("Channel not found");
    }

    const convs = await ctx.db
      .query("conversations")
      .withIndex("by_channel_and_contactAddress", (q) =>
        q.eq("channelId", args.channelId),
      )
      .collect();

    const whatsappConvs = convs.filter((c) => c.service === "whatsapp");
    const bestByPhone = new Map<string, Doc<"conversations">>();
    for (const c of whatsappConvs) {
      const phone = c.contactAddress.trim();
      if (!phone) continue;
      const prev = bestByPhone.get(phone);
      if (
        prev === undefined ||
        (!prev.customerId && c.customerId !== undefined)
      ) {
        bestByPhone.set(phone, c);
      }
    }

    const out: Array<{
      customerId: Id<"customers"> | undefined;
      name: string | undefined;
      phone: string;
      recipientLabel: string;
      tags: string[];
    }> = [];

    for (const c of bestByPhone.values()) {
      const phone = c.contactAddress.trim();
      if (c.customerId !== undefined) {
        const cust = await ctx.db.get(c.customerId);
        if (cust !== null && cust.orgId === resolvedOrgId) {
          out.push({
            customerId: cust._id,
            name: cust.name?.trim() || c.contactName,
            phone: (cust.phone?.trim() || phone) as string,
            recipientLabel: customerRecipientLabel(cust),
            tags: cust.tags ?? [],
          });
          continue;
        }
      }
      out.push({
        customerId: undefined,
        name: c.contactName,
        phone,
        recipientLabel: phone,
        tags: [],
      });
    }

    out.sort((a, b) =>
      (a.name ?? a.recipientLabel).localeCompare(
        b.name ?? b.recipientLabel,
        undefined,
        {
          sensitivity: "base",
        },
      ),
    );
    return out;
  },
});
