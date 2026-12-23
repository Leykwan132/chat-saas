import { v, type Infer } from "convex/values";
import { components } from "./_generated/api";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { resolvePlanKeyFromStripePriceId } from "./planStripe";
import {
  handleSubscriptionDeleted,
  handleSubscriptionUpdated,
} from "./stripeSubscriptionEvents";
import { getTeamByWorkosOrgId } from "./teamHelpers";

export const subscriptionSnapshot = v.object({
  version: v.number(),
  stripeSubscriptionId: v.string(),
  stripeCustomerId: v.string(),
  status: v.string(),
  priceId: v.string(),
  currentPeriodEnd: v.number(),
  cancelAtPeriodEnd: v.boolean(),
  cancelAt: v.optional(v.number()),
  quantity: v.optional(v.number()),
  metadata: v.record(v.string(), v.string()),
});

export function readSubscriptionVersion(ctx: QueryCtx, subscriptionId: string) {
  return ctx.db
    .query("stripeSubscriptionVersions")
    .withIndex("by_subscription", (q) => q.eq("subscriptionId", subscriptionId))
    .unique();
}

async function linkedSubscription(ctx: MutationCtx, orgId: string) {
  if (orgId.startsWith("user_")) {
    const owner = await ctx.db
      .query("users")
      .withIndex("by_workosUserId", (q) => q.eq("workosUserId", orgId))
      .unique();
    return owner?.stripeSubscriptionId;
  }
  return (await getTeamByWorkosOrgId(ctx, orgId))?.stripeSubscriptionId;
}

export async function commitSubscription(
  ctx: MutationCtx,
  snapshot: Infer<typeof subscriptionSnapshot>,
): Promise<boolean> {
  const { version, stripeCustomerId, ...fields } = snapshot;
  const { stripeSubscriptionId, status, priceId, currentPeriodEnd, metadata } =
    fields;
  const checkpoint = await readSubscriptionVersion(ctx, stripeSubscriptionId);
  if ((checkpoint?.version ?? 0) !== version) return false;
  const existing = await ctx.runQuery(
    components.stripe.public.getSubscription,
    { stripeSubscriptionId },
  );
  const orgId = metadata.orgId;
  if (
    existing &&
    (existing.stripeCustomerId !== stripeCustomerId ||
      (existing.orgId && existing.orgId !== orgId))
  )
    throw new Error("Stripe subscription ownership mismatch");
  const canceled = status === "canceled";
  if (!canceled) resolvePlanKeyFromStripePriceId(priceId);
  if (canceled) {
    await ctx.runMutation(components.stripe.private.handleSubscriptionDeleted, {
      stripeSubscriptionId,
      currentPeriodEnd,
      cancelAt: fields.cancelAt,
      cancelAtPeriodEnd: fields.cancelAtPeriodEnd,
    });
  } else if (existing) {
    await ctx.runMutation(
      components.stripe.private.handleSubscriptionUpdated,
      fields,
    );
  } else {
    await ctx.runMutation(components.stripe.private.handleSubscriptionCreated, {
      ...fields,
      stripeCustomerId,
    });
  }
  if (orgId) {
    if (canceled) {
      if ((await linkedSubscription(ctx, orgId)) === stripeSubscriptionId) {
        await handleSubscriptionDeleted(ctx, { orgId, stripeSubscriptionId });
      }
    } else {
      await handleSubscriptionUpdated(ctx, {
        stripeSubscriptionId,
        stripeCustomerId,
        status,
        priceId,
        currentPeriodEnd,
        orgId,
      });
    }
  }
  if (checkpoint) await ctx.db.patch(checkpoint._id, { version: version + 1 });
  else
    await ctx.db.insert("stripeSubscriptionVersions", {
      subscriptionId: stripeSubscriptionId,
      version: 1,
    });
  return true;
}
