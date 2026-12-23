import { createReplyFixture } from "../tests/inboxReplyFixture";
import { expect, test, vi } from "vitest";
import { internal } from "./_generated/api";
import { withComponents } from "./testUtils";
const modules = import.meta.glob("./**/*.ts");
test("Incoming message is saved exactly once to the agent thread", async () => {
  vi.useFakeTimers();
  const t = createReplyFixture(modules);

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

  const result = await t.mutation(
    internal.chat.inbox.internalIngestChannelMessage,
    {
      channelId,
      externalId: "ext-msg-123",
      contactAddress: "+60123456789",
      contactName: "John Doe",
      direction: "incoming",
      content: "Hello there",
      contentType: "text",
      timestampMs: Date.now(),
      isHistorical: true,
    },
  );

  const conv = await t.run(async (ctx) => {
    return await ctx.db.get(result.conversationId);
  });
  expect(conv).not.toBeNull();

  const agentMessages = await withComponents(t).runInComponent(
    "agent",
    async (ctx) => {
      return await ctx.db.query("messages").collect();
    },
  );

  expect(agentMessages.length).toBe(1);
  expect(agentMessages[0].message.role).toBe("user");
  expect(agentMessages[0].text).toBe("Hello there");

  const ingestionState = await t.run(async (ctx) => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_externalId", (q) => q.eq("externalId", "ext-msg-123"))
      .collect();
    const analyticsRequests = await ctx.db
      .query("conversationAnalyticsDirtyRequests")
      .collect();
    return { messages, analyticsRequests };
  });

  expect(result.messageIds).toEqual(
    ingestionState.messages.map((message) => message._id),
  );
  expect(ingestionState.analyticsRequests).toHaveLength(0);

  const liveResult = await t.mutation(
    internal.whatsappWebhook
      .ingestIncomingMessageAndTriggerAnalyticsWorkflowAndAi,
    {
      phoneNumberId: "phone-id-123",
      externalId: "live-whatsapp-1",
      from: "+60123456790",
      timestampMs: Date.now(),
      content: "Help me",
      profileName: "Jane Doe",
    },
  );

  const analyticsRequests = await t.run(async (ctx) => {
    return await ctx.db.query("conversationAnalyticsDirtyRequests").collect();
  });
  const aiWork = await withComponents(t).runInComponent(
    "inboxAiReplyWorkpool",
    async (ctx) => await ctx.db.query("work").collect(),
  );
  const indicatorWork = await withComponents(t).runInComponent(
    "metaIndicatorWorkpool",
    async (ctx) => await ctx.db.query("work").collect(),
  );

  expect(liveResult?.skipped).toBe(false);
  expect(analyticsRequests).toHaveLength(1);
  expect(aiWork).toHaveLength(1);
  expect(indicatorWork).toHaveLength(1);

  await t.run(async (ctx) => {
    await ctx.db.patch(result.conversationId, {
      assignToAiAgent: false,
    });
  });
  const aiDisabledResult = await t.mutation(
    internal.chat.inbox.internalIngestChannelMessage,
    {
      channelId,
      externalId: "ai-disabled-message",
      contactAddress: "+60123456789",
      direction: "incoming",
      content: "Do not enqueue AI",
      contentType: "text",
      timestampMs: Date.now(),
      isHistorical: false,
    },
  );
  expect(aiDisabledResult.shouldEnqueueAi).toBe(false);

  await t.run(async (ctx) => {
    await ctx.db.patch(result.conversationId, {
      assignToAiAgent: true,
      assignedAgentId: undefined,
    });
  });
  const unassignedResult = await t.mutation(
    internal.chat.inbox.internalIngestChannelMessage,
    {
      channelId,
      externalId: "ai-unassigned-message",
      contactAddress: "+60123456789",
      direction: "incoming",
      content: "No assigned agent",
      contentType: "text",
      timestampMs: Date.now(),
      isHistorical: false,
    },
  );
  expect(unassignedResult.shouldEnqueueAi).toBe(false);
});
