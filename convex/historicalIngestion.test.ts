import { createReplyFixture } from "../tests/inboxReplyFixture";
import { expect, test, vi } from "vitest";
import { internal } from "./_generated/api";
import { withComponents } from "./testUtils";
const modules = import.meta.glob("./**/*.ts");
test("internalIngestHistoricalChannelMessage ingests without enqueuing AI reply or mark-seen", async () => {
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
    internal.chat.inbox.internalIngestHistoricalChannelMessage,
    {
      channelId,
      externalId: "hist-msg-1",
      contactAddress: "+60123456789",
      contactName: "Jane Doe",
      direction: "incoming",
      content: "Historical hello",
      contentType: "text",
      timestampMs: Date.now(),
      isHistorical: false,
    },
  );

  expect(result.skipped).toBe(false);
  expect(result.conversationId).toBeDefined();

  const message = await t.run(async (ctx) => {
    return await ctx.db
      .query("messages")
      .withIndex("by_externalId", (q) => q.eq("externalId", "hist-msg-1"))
      .unique();
  });
  expect(message).not.toBeNull();
  expect(message?.content).toBe("Historical hello");

  const directAnalyticsRequests = await t.run(async (ctx) => {
    return await ctx.db.query("conversationAnalyticsDirtyRequests").collect();
  });
  expect(directAnalyticsRequests).toHaveLength(0);

  const syncResult = await t.mutation(
    internal.instagramSync.internalIngestMessage,
    {
      channelId,
      externalId: "hist-sync-msg-1",
      contactAddress: "+60123456790",
      direction: "incoming",
      content: "Synced historical hello",
      timestampMs: Date.now(),
    },
  );
  const syncAnalyticsRequests = await t.run(async (ctx) => {
    return await ctx.db.query("conversationAnalyticsDirtyRequests").collect();
  });

  expect(syncResult?.skipped).toBe(false);
  expect(syncAnalyticsRequests).toHaveLength(1);

  const enqueuedWork = await withComponents(t).runInComponent(
    "inboxAiReplyWorkpool",
    async (ctx) => await ctx.db.query("work").collect(),
  );
  expect(enqueuedWork.length).toBe(0);

  const dup = await t.mutation(
    internal.chat.inbox.internalIngestHistoricalChannelMessage,
    {
      channelId,
      externalId: "hist-msg-1",
      contactAddress: "+60123456789",
      direction: "incoming",
      content: "Historical hello",
      contentType: "text",
      timestampMs: Date.now(),
      isHistorical: false,
    },
  );
  expect(dup.skipped).toBe(true);
});
