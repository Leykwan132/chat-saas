import { expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { manualEscalationFixture } from "../tests/manualEscalationFixture";

vi.mock("./conversationLogs", () => ({ logConversationEvent: vi.fn() }));

vi.mock("./chat/threads", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./chat/threads")>()),
  saveHumanReply: vi.fn().mockResolvedValue("saved-reply"),
}));

test("a member can pause AI independently of assignment permission", async () => {
  const f = await manualEscalationFixture();
  await f.t.run((ctx) =>
    ctx.db.patch(f.teamId, {
      memberPermissions: ["chats:read", "chats:reply", "chats:takeover"],
    }),
  );
  const conversation = { conversationId: f.conversationId };
  const access = await f.authed.query(api.teamAccess.getCurrentUserAccess, {});
  expect(access?.permissions).toContain("chats:takeover");
  expect(access?.permissions).not.toContain("chats:assign");

  await f.authed.mutation(api.conversations.setConversationAiEnabled, {
    ...conversation,
    enabled: false,
  });
  expect((await f.conversation())?.assignToAiAgent).toBe(false);

  await expect(
    f.authed.mutation(api.inboxManualResume.set, {
      ...conversation,
      minutes: 0,
    }),
  ).rejects.toThrow("Forbidden");
  await expect(
    f.authed.mutation(api.inboxManualResume.set, {
      ...conversation,
      minutes: 5,
    }),
  ).rejects.toThrow("Forbidden");

  await f.t.run((ctx) =>
    ctx.db.patch(f.conversationId, { assignToAiAgent: true }),
  );
  await f.authed.mutation(api.inboxManualResume.set, {
    ...conversation,
    minutes: 5,
  });
  expect((await f.conversation())?.assignToAiAgent).toBe(false);
  expect((await f.conversation())?.manualAiResumeAt).toBeGreaterThan(f.now);

  await expect(
    f.authed.mutation(api.conversations.setConversationLeadOwner, {
      ...conversation,
      workosUserId: "another-teammate",
    }),
  ).rejects.toThrow("Forbidden");
});

test("assignment permission alone cannot pause AI", async () => {
  const f = await manualEscalationFixture();
  await f.t.run((ctx) =>
    ctx.db.patch(f.teamId, {
      memberPermissions: ["chats:read", "chats:assign"],
    }),
  );
  const conversation = { conversationId: f.conversationId };
  await expect(
    f.authed.mutation(api.conversations.setConversationAiEnabled, {
      ...conversation,
      enabled: false,
    }),
  ).rejects.toThrow("Forbidden");
  await expect(
    f.authed.mutation(api.inboxManualResume.set, {
      ...conversation,
      minutes: 5,
    }),
  ).rejects.toThrow("Forbidden");
  expect((await f.conversation())?.assignToAiAgent).toBe(true);
});

test("sending a reply without takeover permission preserves AI assignment", async () => {
  const f = await manualEscalationFixture();
  await f.t.run(async (ctx) => {
    await ctx.db.patch(f.teamId, {
      memberPermissions: ["chats:read", "chats:reply"],
    });
    await ctx.db.patch(f.conversationId, { unreadCount: 0 });
  });
  await expect(
    f.authed.action(api.chat.inboxActions.sendReply, {
      conversationId: f.conversationId,
      content: "Customer follow-up",
    }),
  ).resolves.toEqual({ agentMessageId: "saved-reply" });
  expect((await f.conversation())?.assignToAiAgent).toBe(true);
});
