import { createReplyFixture } from "../tests/inboxReplyFixture";
import { expect, test } from "vitest";
import { internal } from "./_generated/api";
import { withComponents } from "./testUtils";
const modules = import.meta.glob("./**/*.ts");
test("AI reply worker retains the generated reply when channel delivery fails", async () => {
  const t = createReplyFixture(modules);

  const userId = await t.run(async (ctx) => {
    return await ctx.db.insert("users", {
      workosUserId: "user-123",
      email: "test@example.com",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  });

  await t.run(async (ctx) => {
    const id = await ctx.db.insert("teams", {
      type: "organizational",
      name: "Mock Team",
      ownerId: userId,
      workosOrgId: "org-123",
      stripeSubscriptionId: "sub-123",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    await ctx.db.patch(userId, { activeTeamId: id, updatedAt: Date.now() });
    return id;
  });

  const agentId = await t.run(async (ctx) => {
    return await ctx.db.insert("agents", {
      name: "Support Agent",
      provider: "openrouter",
      model: "deepseek/deepseek-v4.1-flash-1214",
      systemPrompt: "You are a support agent.",
      templateKey: "blank",
      fileSize: 0,
      userId: "user-123",
      orgId: "org-123",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  });

  const channelId = await t.run(async (ctx) => {
    return await ctx.db.insert("channels", {
      conversationCount: 0,
      orgId: "org-123",
      service: "whatsapp",
      phoneNumberId: "phone-id-123",
      accessToken: "token-123",
      status: "connected",
      connectedByUserId: "user-123",
      defaultAgentId: agentId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  });

  await withComponents(t).runInComponent("stripe", async (ctx) => {
    await ctx.db.insert("subscriptions", {
      stripeSubscriptionId: "sub-123",
      stripeCustomerId: "cust-123",
      status: "active",
      currentPeriodEnd: Math.floor(Date.now() / 1000) + 86400 * 30,
      cancelAtPeriodEnd: false,
      priceId: "price_growth_monthly",
    });
  });

  const result = await t.mutation(
    internal.chat.inbox.internalIngestChannelMessage,
    {
      channelId,
      externalId: "ext-msg-456",
      contactAddress: "+60123456789",
      contactName: "Jane Doe",
      direction: "incoming",
      content: "Help me",
      contentType: "text",
      timestampMs: Date.now(),
      isHistorical: true,
    },
  );

  await t.run(async (ctx) => {
    const now = Date.now();
    await ctx.db.insert("userCreditPeriods", {
      userId,
      periodStart: now,
      periodEnd: now + 30 * 24 * 60 * 60 * 1000,
      grantedCredits: 1000,
      usedCredits: 0,
      createdAt: now,
      updatedAt: now,
    });
  });

  await t.action(internal.chat.inbox.generateAiReplyWorker, {
    conversationId: result.conversationId,
    promptContent: "Help me",
    promptMessageId: result.agentMessageId,
  });

  const agentMessages = await withComponents(t).runInComponent(
    "agent",
    async (ctx) => {
      return await ctx.db.query("messages").collect();
    },
  );

  expect(agentMessages.length).toBe(3);
  expect(agentMessages[0].message.role).toBe("user");
  expect(agentMessages[0].text).toBe("Help me");
  expect(agentMessages[1].message.role).toBe("user");
  expect(agentMessages[2].message.role).toBe("assistant");
  expect(agentMessages[2].text).toBe("Mock response");

  const outboundMessage = await t.run(async (ctx) => {
    return await ctx.db
      .query("messages")
      .withIndex("by_conversationId_and_createdAt", (q) =>
        q.eq("conversationId", result.conversationId),
      )
      .order("desc")
      .first();
  });

  expect(outboundMessage?.direction).toBe("outgoing");
  expect(outboundMessage?.content).toBe("Mock response");
  expect(outboundMessage?.status).toBe("failed");
  expect(outboundMessage?.failureReason).toBe("WhatsApp unavailable");

  const conversation = await t.run(
    async (ctx) => await ctx.db.get(result.conversationId),
  );
  expect(conversation?.lastMessagePreview).toBe("Mock response");
  expect(conversation?.lastMessageSentByAi).toBe(true);
});
