/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

async function createAuthenticatedFixture(subject: string) {
  const t = convexTest(schema, modules);
  const authed = t.withIdentity({ subject });
  await authed.mutation(api.authUtils.upsertUser, {});
  const agentId = await t.run(async (ctx) => {
    return await ctx.db.insert("agents", {
      name: "WhatsApp agent",
      provider: "openrouter",
      model: "test-model",
      systemPrompt: "Help customers",
      templateKey: "blank",
      fileSize: 0,
      userId: subject,
      orgId: "",
      createdAt: 1_700_000_000_000,
      updatedAt: 1_700_000_000_000,
    });
  });
  return { t, authed, agentId };
}

test("beginConnectionAttempt creates an attempt without client agent context", async () => {
  const { t, authed } = await createAuthenticatedFixture("user-owner");

  const attemptId = await authed.mutation(
    api.whatsappEmbeddedSignup.beginConnectionAttempt,
    {},
  );

  const attempt = await t.run(async (ctx) => await ctx.db.get(attemptId));
  expect(attempt).toMatchObject({
    connectedByUserId: "user-owner",
    orgId: "",
    status: "started",
  });
  expect(attempt?.agentId).toBeUndefined();
  expect(attempt?.wabaId).toBeUndefined();
  expect(attempt?.phoneNumberId).toBeUndefined();
});

test("a failed attempt cannot advance and allows a new attempt", async () => {
  const { t, authed } = await createAuthenticatedFixture("user-owner");
  const attemptId = await authed.mutation(
    api.whatsappEmbeddedSignup.beginConnectionAttempt,
    {},
  );
  await t.mutation(
    internal.whatsappEmbeddedSignup.internalUpdateConnectionAttempt,
    {
      attemptId,
      status: "error",
      lastError:
        "This WhatsApp phone number is already connected to another workspace.",
    },
  );

  await expect(
    t.mutation(
      internal.whatsappEmbeddedSignup.internalUpdateConnectionAttempt,
      {
        attemptId,
        status: "token_ready",
      },
    ),
  ).rejects.toThrow("This connection attempt is no longer active.");
  expect(await t.run(async (ctx) => await ctx.db.get(attemptId))).toMatchObject(
    { status: "error" },
  );
  expect(
    await authed.mutation(
      api.whatsappEmbeddedSignup.beginConnectionAttempt,
      {},
    ),
  ).not.toBe(attemptId);
});

test("beginConnectionAttempt persists the initiating workspace agent", async () => {
  const { t, authed, agentId } = await createAuthenticatedFixture("user-owner");

  const attemptId = await authed.mutation(
    api.whatsappEmbeddedSignup.beginConnectionAttempt,
    { agentId },
  );

  expect(await t.run(async (ctx) => await ctx.db.get(attemptId))).toMatchObject(
    {
      agentId,
    },
  );
});

test("beginConnectionAttempt rejects a second open attempt", async () => {
  const { authed } = await createAuthenticatedFixture("user-owner");
  await authed.mutation(api.whatsappEmbeddedSignup.beginConnectionAttempt, {});

  await expect(
    authed.mutation(api.whatsappEmbeddedSignup.beginConnectionAttempt, {}),
  ).rejects.toThrow(
    "You already have a WhatsApp connection in progress. Cancel it before starting a new one.",
  );
});
