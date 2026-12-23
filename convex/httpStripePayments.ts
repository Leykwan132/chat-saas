import { httpRouter } from "convex/server";
import { components, internal } from "./_generated/api";
import { registerRoutes } from "@convex-dev/stripe";
import {
  STRIPE_CREDITS_AMOUNT_METADATA_KEY,
  STRIPE_EXTRA_CREDITS_METADATA_TYPE,
} from "../shared/planCatalog";

type StripeEventLike<T> = {
  data: {
    object: T;
  };
};

type StripeMetadata = Record<string, string | undefined>;

type StripeCustomerRef = string | { id?: string } | null;

type StripePaymentIntentPayload = {
  id: string;
  status?: string;
  customer?: StripeCustomerRef;
  metadata?: StripeMetadata | null;
};

function getStripeEventObject<T>(event: unknown): T {
  return (event as StripeEventLike<T>).data.object;
}

function getStripeCustomerId(customer: StripeCustomerRef): string | null {
  if (typeof customer === "string") {
    return customer;
  }
  return customer?.id ?? null;
}

const http = httpRouter();
registerRoutes(http, components.stripe, {
  webhookPath: "/stripe/webhook",
  events: {
    "payment_intent.succeeded": async (ctx, event: unknown) => {
      console.log("payment_intent.succeeded", event);
      const paymentIntent =
        getStripeEventObject<StripePaymentIntentPayload>(event);
      if (paymentIntent.status !== "succeeded") {
        console.log("payment_intent.succeeded exit: status not succeeded", {
          stripePaymentIntentId: paymentIntent.id,
          status: paymentIntent.status,
        });
        return;
      }

      const storedPayment = await ctx.runQuery(
        components.stripe.public.getPayment,
        {
          stripePaymentIntentId: paymentIntent.id,
        },
      );
      if (!storedPayment || storedPayment.status !== "succeeded") {
        console.warn(
          "payment_intent.succeeded exit: no stored succeeded payment",
          {
            stripePaymentIntentId: paymentIntent.id,
            hasStoredPayment: Boolean(storedPayment),
            storedPaymentStatus: storedPayment?.status,
          },
        );
        return;
      }

      const metadata = {
        ...(storedPayment.metadata ?? {}),
        ...(paymentIntent.metadata ?? {}),
      };
      if (metadata.type !== STRIPE_EXTRA_CREDITS_METADATA_TYPE) {
        console.log(
          "payment_intent.succeeded exit: not extra-credits payment",
          {
            stripePaymentIntentId: paymentIntent.id,
            metadataType: metadata.type,
          },
        );
        return;
      }

      const creditsRaw =
        metadata[STRIPE_CREDITS_AMOUNT_METADATA_KEY] ?? metadata.creditsAmount;
      if (creditsRaw === undefined) {
        console.warn(
          "payment_intent.succeeded exit: missing credits metadata",
          {
            stripePaymentIntentId: paymentIntent.id,
          },
        );
        return;
      }

      const creditsToGrant = Number.parseInt(String(creditsRaw), 10);
      if (!Number.isFinite(creditsToGrant) || creditsToGrant <= 0) {
        console.warn(
          "payment_intent.succeeded exit: invalid credits metadata",
          {
            stripePaymentIntentId: paymentIntent.id,
            creditsRaw,
            creditsToGrant,
          },
        );
        return;
      }

      const stripeCustomerId =
        getStripeCustomerId(paymentIntent.customer ?? null) ??
        storedPayment.stripeCustomerId;
      if (!stripeCustomerId) {
        console.warn("payment_intent.succeeded exit: missing customer", {
          stripePaymentIntentId: paymentIntent.id,
        });
        return;
      }

      const customer = await ctx.runQuery(
        components.stripe.public.getCustomer,
        {
          stripeCustomerId,
        },
      );
      if (!customer?.userId) {
        console.warn("payment_intent.succeeded exit: customer not mapped", {
          stripePaymentIntentId: paymentIntent.id,
          stripeCustomerId,
        });
        return;
      }

      const orgId = (metadata.orgId as string | undefined) ?? customer.userId;

      console.log("payment_intent.succeeded granting credits", {
        stripePaymentIntentId: paymentIntent.id,
        orgId,
        creditsToGrant,
      });
      await ctx.runMutation(
        internal.stripe.handlePaymentIntentSucceededInternal,
        {
          stripePaymentIntentId: paymentIntent.id,
          orgId,
          creditsToGrant,
        },
      );
    },
  },
});
export default http;
