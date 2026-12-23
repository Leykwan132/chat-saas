import { convexTest } from "convex-test";

import Stripe from "stripe";
import { afterEach, expect, test, vi } from "vitest";
import { components, internal } from "./_generated/api";
import schema from "./schema";

import stripeSchema from "../node_modules/@convex-dev/stripe/dist/component/schema.js";

const modules = import.meta.glob("./**/*.ts");
const subscriptionId = "sub_sync";
const orgId = "user_sync";
const secret = "whsec_test";
const key = "sk_test_local";
const live = {
  id: subscriptionId,
  customer: "cus_sync",
  status: "active",
  metadata: { orgId },
  cancel_at_period_end: false,
  cancel_at: null,
  items: {
    has_more: false,
    data: [
      {
        price: { id: "mock_pro_mo" },
        current_period_end: 2000000000,
        quantity: 1,
      },
    ],
  },
};
const snapshot = {
  version: 0,
  stripeCustomerId: live.customer,
  stripeSubscriptionId: subscriptionId,
  status: "active",
  metadata: { orgId },
  cancelAtPeriodEnd: false,
  priceId: "mock_pro_mo",
  currentPeriodEnd: 2000000000,
  quantity: 1,
};

function setup() {
  for (const name of [
    "WORKOS_CLIENT_ID",
    "WORKOS_API_KEY",
    "WORKOS_WEBHOOK_SECRET",
  ])
    vi.stubEnv(name, "test");
  vi.stubEnv("STRIPE_SECRET_KEY", key);
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
  const t = convexTest(schema, modules);
  t.registerComponent("stripe", stripeSchema, {
    public: () =>
      import("../node_modules/@convex-dev/stripe/dist/component/public.js"),
    private: () =>
      import("../node_modules/@convex-dev/stripe/dist/component/private.js"),
    "_generated/server": () =>
      import("../node_modules/@convex-dev/stripe/dist/component/_generated/server.js"),
  });
  const read = () =>
    t.run((ctx) =>
      ctx.runQuery(components.stripe.public.getSubscription, {
        stripeSubscriptionId: subscriptionId,
      }),
    );
  async function deliver(type = "customer.subscription.updated", valid = true) {
    const payload = JSON.stringify({
      id: "evt_old",
      type,
      data: {
        object: {
          id: subscriptionId,
          items: { data: [{ price: { id: "retired" } }] },
        },
      },
    });
    const signature = await new Stripe(
      key,
    ).webhooks.generateTestHeaderStringAsync({ payload, secret });
    return t.fetch("/stripe/webhook", {
      method: "POST",
      headers: { "stripe-signature": valid ? signature : "bad" },
      body: payload,
    });
  }
  async function owner() {
    return t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        workosUserId: orgId,
        email: "test@example.com",
        createdAt: 1,
        updatedAt: 1,
        stripePriceId: "mock_pro_mo",
        stripeSubscriptionId: subscriptionId,
        stripeCustomerId: live.customer,
      });
      await ctx.db.insert("userCreditPeriods", {
        userId,
        periodStart: 1,
        periodEnd: Date.now() + 86400000,
        grantedCredits: 8000,
        usedCredits: 25,
        createdAt: 1,
        updatedAt: 1,
      });
      return userId;
    });
  }
  return { t, read, deliver, owner };
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("a signed stale update and a late create both fetch live Stripe before applying", async () => {
  const { t, read, deliver, owner } = setup();
  const user = await owner();
  const fetchLive = vi.fn(async () => Response.json(live));
  vi.stubGlobal("fetch", fetchLive);
  expect((await deliver()).status).toBe(200);
  expect((await deliver("customer.subscription.created")).status).toBe(200);
  expect(fetchLive).toHaveBeenCalledTimes(2);
  expect((await read())?.priceId).toBe("mock_pro_mo");
  expect((await t.run((ctx) => ctx.db.get(user)))?.stripePriceId).toBe(
    "mock_pro_mo",
  );
});
test("rejects invalid signatures before retrieving a subscription", async () => {
  const { deliver } = setup();
  const fetchLive = vi.fn();
  vi.stubGlobal("fetch", fetchLive);
  expect((await deliver(undefined, false)).status).toBe(400);
  expect(fetchLive).not.toHaveBeenCalled();
});
test("rejects retired live prices and rolls back a failed account update", async () => {
  const { t, read } = setup();
  await expect(
    t.mutation(internal.stripe.applySubscriptionSnapshot, {
      ...snapshot,
      priceId: "retired",
    }),
  ).rejects.toThrow("Unknown Stripe price");
  await expect(
    t.mutation(internal.stripe.applySubscriptionSnapshot, snapshot),
  ).rejects.toThrow("User not found");
  expect(await read()).toBeNull();
  expect(
    await t.query(internal.stripe.subscriptionVersion, { subscriptionId }),
  ).toBe(0);
});
test("a slower fetch cannot overwrite a newer commit", async () => {
  const { t, read, owner } = setup();
  await owner();
  expect(
    await t.mutation(internal.stripe.applySubscriptionSnapshot, snapshot),
  ).toBe(true);
  expect(
    await t.mutation(internal.stripe.applySubscriptionSnapshot, {
      ...snapshot,
      priceId: "mock_free_mo",
    }),
  ).toBe(false);
  expect((await read())?.priceId).toBe("mock_pro_mo");
});
test("other signed events still reach the component", async () => {
  const { t, deliver } = setup();
  expect((await deliver("customer.created")).status).toBe(200);
  expect(
    await t.run((ctx) =>
      ctx.runQuery(components.stripe.public.getCustomer, {
        stripeCustomerId: subscriptionId,
      }),
    ),
  ).toBeTruthy();
});
test("refetches live state when another delivery commits during the Stripe read", async () => {
  const { t, owner, deliver, read } = setup();
  await owner();
  const fetchLive = vi
    .fn(async () => Response.json(live))
    .mockImplementationOnce(async () => {
      await t.mutation(internal.stripe.applySubscriptionSnapshot, snapshot);
      return Response.json({
        ...live,
        items: {
          data: [{ ...live.items.data[0], price: { id: "mock_free_mo" } }],
        },
      });
    });
  vi.stubGlobal("fetch", fetchLive);
  expect((await deliver()).status).toBe(200);
  expect(fetchLive).toHaveBeenCalledTimes(2);
  expect((await read())?.priceId).toBe("mock_pro_mo");
});
test("a canceled historical subscription cannot displace a replacement", async () => {
  const { t, owner, deliver, read } = setup();
  const user = await owner();
  await t.run((ctx) =>
    ctx.db.patch(user, { stripeSubscriptionId: "sub_replacement" }),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ ...live, status: "canceled" })),
  );
  expect((await deliver("customer.subscription.deleted")).status).toBe(200);
  expect(await read()).toBeNull();
  expect((await t.run((ctx) => ctx.db.get(user)))?.stripeSubscriptionId).toBe(
    "sub_replacement",
  );
});
test("a live cancellation is applied once even when an older update arrives later", async () => {
  const { t, owner, deliver, read } = setup();
  const user = await owner();
  await t.mutation(internal.stripe.applySubscriptionSnapshot, snapshot);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ ...live, status: "canceled" })),
  );
  expect((await deliver("customer.subscription.deleted")).status).toBe(200);
  expect((await deliver()).status).toBe(200);
  expect((await read())?.status).toBe("canceled");
  expect(
    (await t.run((ctx) => ctx.db.get(user)))?.stripeSubscriptionId,
  ).toBeUndefined();
  expect(
    await t.run((ctx) => ctx.db.query("creditLogs").collect()),
  ).toHaveLength(1);
});

test("a failed Stripe read preserves the last good subscription and requests retry", async () => {
  const { t, read, deliver, owner } = setup();
  await owner();
  await t.mutation(internal.stripe.applySubscriptionSnapshot, snapshot);
  const before = await read();
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json(
        { error: { message: "Missing subscription" } },
        { status: 404 },
      ),
    ),
  );
  expect((await deliver()).status).toBe(500);
  expect(log).toHaveBeenCalled();
  expect(await read()).toEqual(before);
  expect(
    await t.query(internal.stripe.subscriptionVersion, { subscriptionId }),
  ).toBe(1);
});

test("renewal updates both period ends without granting credits twice", async () => {
  const { t, read, deliver, owner } = setup();
  const userId = await owner();
  await t.mutation(internal.stripe.applySubscriptionSnapshot, snapshot);
  const end = snapshot.currentPeriodEnd + 2592000;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        ...live,
        items: { data: [{ ...live.items.data[0], current_period_end: end }] },
      }),
    ),
  );
  expect((await deliver()).status).toBe(200);
  expect((await deliver()).status).toBe(200);
  expect((await read())?.currentPeriodEnd).toBe(end);
  expect(
    (await t.run((ctx) => ctx.db.get(userId)))
      ?.stripeSubscriptionCurrentPeriodEnd,
  ).toBe(end * 1000);
  expect(
    await t.run((ctx) => ctx.db.query("userCreditPeriods").collect()),
  ).toEqual([
    expect.objectContaining({ grantedCredits: 8000, usedCredits: 25 }),
  ]);
  expect(
    await t.run((ctx) => ctx.db.query("creditLogs").collect()),
  ).toHaveLength(0);
});
