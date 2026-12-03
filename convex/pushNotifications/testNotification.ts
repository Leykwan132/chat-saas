import { v } from "convex/values";
import { mutation } from "../_generated/server";
import { subscriptionAccess } from "./access";
import { queuePushDelivery } from "./dispatch";

export const send = mutation({
  args: { agentId: v.id("agents"), origin: v.string(), endpoint: v.string() },
  returns: v.object({
    status: v.union(v.literal("queued"), v.literal("cooldown")),
    retryAt: v.number(),
  }),
  handler: async (ctx, args) => {
    const { auth } = await subscriptionAccess(ctx, args.agentId, args.origin);
    const device = await ctx.db
      .query("pushDevices")
      .withIndex("by_endpoint", (q) => q.eq("endpoint", args.endpoint))
      .unique();
    if (
      !device ||
      device.ownerTokenIdentifier !== auth.identity.tokenIdentifier ||
      device.origin !== args.origin
    )
      throw new Error("Device not found");
    const now = Date.now();
    const retryAt = (device.lastTestAt ?? 0) + 15_000;
    if (device.lastTestAt !== undefined && now < retryAt)
      return { status: "cooldown" as const, retryAt };
    const subscription = await ctx.db
      .query("pushAgentSubscriptions")
      .withIndex("by_deviceId_and_agentId", (q) =>
        q.eq("deviceId", device._id).eq("agentId", args.agentId),
      )
      .unique();
    if (!subscription?.enabled || !subscription.kinds.length)
      throw new Error("Enable at least one notification type first");
    await ctx.db.patch(device._id, { lastTestAt: now });
    await queuePushDelivery(ctx, subscription._id, {
      kind: subscription.kinds[0],
      eventKey: `test:${device._id}:${now}`,
      title: "Test notification",
      body: "Push notifications are connected on this device.",
      path: `/dashboard/${args.agentId}/notifications`,
    });
    return { status: "queued" as const, retryAt: now + 15_000 };
  },
});
