import { v } from "convex/values";
import { type MutationCtx } from "../_generated/server";
import { internalMutation } from "../triggers";
import type { Id } from "../_generated/dataModel";
import { customerSearchText } from "../customerSearch";
import { channelServiceValidator } from "./broadcast";

export const internalUpsertFromWebhook = internalMutation({
  args: {
    orgId: v.string(),
    service: channelServiceValidator,
    contactAddress: v.string(),
    profileName: v.optional(v.string()),
    whatsappUserId: v.optional(v.string()),
    whatsappUsername: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    customFields: v.optional(v.record(v.string(), v.string())),
    userId: v.optional(v.string()),
    agentId: v.optional(v.id("agents")),
  },
  handler: async (ctx, args): Promise<Id<"customers">> => {
    return await upsertCustomer(ctx, args);
  },
});

export function isSyntheticEmail(email?: string): boolean {
  if (!email) return false;
  const lower = email.toLowerCase().trim();
  return lower.endsWith("@facebook.com") || lower.endsWith("@instagram.com");
}

export async function upsertCustomer(
  ctx: MutationCtx,
  args: {
    orgId: string;
    service: "whatsapp" | "instagram" | "messenger" | "web" | "avatar";
    contactAddress: string;
    profileName?: string;
    whatsappUserId?: string;
    whatsappUsername?: string;
    email?: string;
    phone?: string;
    customFields?: Record<string, string>;
    userId?: string;
    agentId?: Id<"agents">;
  },
): Promise<Id<"customers">> {
  const now = Date.now();
  const existing = await ctx.db
    .query("customers")
    .withIndex("by_orgId_and_service_and_contactAddress", (q) =>
      q
        .eq("orgId", args.orgId)
        .eq("service", args.service)
        .eq("contactAddress", args.contactAddress),
    )
    .unique();

  const inputEmail =
    args.email && !isSyntheticEmail(args.email) ? args.email.trim() : undefined;
  const whatsappUserId =
    args.service === "whatsapp"
      ? args.whatsappUserId?.trim() || undefined
      : undefined;
  const whatsappUsername =
    args.service === "whatsapp"
      ? args.whatsappUsername?.trim() || undefined
      : undefined;

  let resolvedName = args.profileName?.trim();
  if (args.service === "whatsapp" && (!resolvedName || resolvedName === "")) {
    if (whatsappUserId) {
      resolvedName = whatsappUsername ?? args.contactAddress.trim();
    } else {
      const rawPhone = args.phone?.trim() || args.contactAddress.trim();
      resolvedName = rawPhone.startsWith("+") ? rawPhone : `+${rawPhone}`;
    }
  }

  if (existing === null) {
    const phone =
      args.phone?.trim() ||
      (args.service === "whatsapp" && !whatsappUserId
        ? args.contactAddress
        : undefined);
    return await ctx.db.insert("customers", {
      orgId: args.orgId,
      userId: args.userId,
      agentId: args.agentId,
      service: args.service,
      contactAddress: args.contactAddress,
      whatsappUserId,
      whatsappUsername,
      name: resolvedName,
      email: inputEmail,
      phone,
      customFields:
        Object.keys(args.customFields ?? {}).length > 0
          ? args.customFields
          : undefined,
      searchText: customerSearchText({
        name: resolvedName,
        email: inputEmail,
        phone,
        contactAddress: args.contactAddress,
      }),
      tags: [],
      source: args.service,
      firstSeenAt: now,
      lastSeenAt: now,
      createdAt: now,
      updatedAt: now,
    });
  }

  const patch: Record<string, unknown> = {
    lastSeenAt: now,
    updatedAt: now,
  };
  // Only refresh the cached name if we never had one — preserve user edits.
  if (!existing.name && resolvedName) {
    patch.name = resolvedName;
  }
  // Only refresh email/phone if we never had them — preserve user edits.
  if (!existing.email && inputEmail) {
    patch.email = inputEmail;
  }
  if (!existing.phone && args.phone) {
    patch.phone = args.phone.trim();
  }
  if (whatsappUserId && existing.whatsappUserId !== whatsappUserId) {
    patch.whatsappUserId = whatsappUserId;
  }
  if (whatsappUsername && existing.whatsappUsername !== whatsappUsername) {
    patch.whatsappUsername = whatsappUsername;
  }
  if (Object.keys(args.customFields ?? {}).length > 0) {
    patch.customFields = { ...existing.customFields, ...args.customFields };
  }
  patch.searchText = customerSearchText({
    name: (patch.name as string | undefined) ?? existing.name,
    email: (patch.email as string | undefined) ?? existing.email,
    phone: (patch.phone as string | undefined) ?? existing.phone,
    contactAddress: existing.contactAddress,
  });
  await ctx.db.patch(existing._id, patch);
  return existing._id;
}

export const internalSetLastConversation = internalMutation({
  args: {
    customerId: v.id("customers"),
    conversationId: v.id("conversations"),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.customerId, {
      lastConversationId: args.conversationId,
      updatedAt: Date.now(),
    });
  },
});
