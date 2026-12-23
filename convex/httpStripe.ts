import Stripe from "stripe";
import type { HttpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction, type ActionCtx } from "./_generated/server";
import payments from "./httpStripePayments";

const path = "/stripe/webhook";

async function handlePayment(ctx: ActionCtx, request: Request) {
  const route = payments.lookup(path, "POST")?.[0];
  if (!route || !("_handler" in route) || typeof route._handler !== "function")
    throw new Error("Stripe payment handler unavailable");
  return (await route._handler(ctx, request)) as Response;
}

export async function synchronizeSubscription(
  ctx: ActionCtx,
  stripe: Stripe,
  subscriptionId: string,
) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const version = await ctx.runQuery(internal.stripe.subscriptionVersion, {
      subscriptionId,
    });
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const item = subscription.items.data[0];
    if (
      subscription.id !== subscriptionId ||
      subscription.items.has_more ||
      subscription.items.data.length !== 1 ||
      !item ||
      !item.price.id ||
      !item.current_period_end
    )
      throw new Error("Invalid Stripe subscription items");
    const committed = await ctx.runMutation(
      internal.stripe.applySubscriptionSnapshot,
      {
        version,
        stripeSubscriptionId: subscriptionId,
        stripeCustomerId:
          typeof subscription.customer === "string"
            ? subscription.customer
            : subscription.customer.id,
        status: subscription.status,
        priceId: item.price.id,
        currentPeriodEnd: item.current_period_end,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        cancelAt: subscription.cancel_at ?? undefined,
        quantity: item.quantity,
        metadata: subscription.metadata,
      },
    );
    if (committed) return;
  }
  throw new Error("Concurrent Stripe subscription updates require retry");
}

export async function receiveStripeEvent(
  ctx: ActionCtx,
  request: Request,
): Promise<Response> {
  const key = process.env.STRIPE_SECRET_KEY;
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!key || !secret) throw new Error("Missing Stripe webhook configuration");
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });
  const stripe = new Stripe(key, {
    httpClient: Stripe.createFetchHttpClient(fetch),
  });
  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, secret);
  } catch {
    return new Response("Invalid webhook signature", { status: 400 });
  }
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      try {
        await synchronizeSubscription(ctx, stripe, event.data.object.id);
        return Response.json({ received: true });
      } catch (error) {
        console.error(
          "Stripe subscription sync failed",
          event.id,
          event.data.object.id,
          error,
        );
        return new Response("Subscription sync failed", { status: 500 });
      }
    default:
      return handlePayment(
        ctx,
        new Request(request.url, {
          method: "POST",
          headers: request.headers,
          body,
        }),
      );
  }
}

export function registerStripeRoutes(http: HttpRouter) {
  http.route({ path, method: "POST", handler: httpAction(receiveStripeEvent) });
}
