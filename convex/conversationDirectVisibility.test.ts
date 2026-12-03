import { expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { manualEscalationFixture } from "../tests/manualEscalationFixture";

vi.mock("./authUtils", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./authUtils")>();
  return {
    ...actual,
    getAuthContext: async (
      ...args: Parameters<typeof actual.getAuthContext>
    ) => ({
      ...(await actual.getAuthContext(...args)),
      orgId: "org",
    }),
  };
});

async function restrictedFixture() {
  const f = await manualEscalationFixture();
  await f.t.run(async (ctx) => {
    const now = Date.now();
    const partnerId = await ctx.db.insert("whiteLabelPartners", {
      name: "Partner",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("whiteLabelPartnerOrganizations", {
      partnerId,
      teamId: f.teamId,
      createdByUserId: (await ctx.db.get(f.teamId))!.ownerId,
      status: "active",
      memberAssignedChatsOnly: true,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(f.conversationId, { assignedUserId: "someone-else" });
  });
  return f;
}

test("restricted member cannot open an unassigned conversation by ID or thread", async () => {
  const f = await restrictedFixture();
  expect(
    await f.authed.query(api.conversations.get, {
      conversationId: f.conversationId,
    }),
  ).toBeNull();
  expect(
    await f.authed.query(api.chat.streaming.getConversationByThreadId, {
      threadId: "thread",
    }),
  ).toBeNull();
  expect(
    await f.authed.query(api.messages.listRecentForConversation, {
      conversationId: f.conversationId,
    }),
  ).toEqual([]);
  expect(
    await f.authed.query(api.conversationLogs.listByConversation, {
      conversationId: f.conversationId,
    }),
  ).toEqual([]);
});

test("restricted member cannot mutate another member's conversation", async () => {
  const f = await restrictedFixture();
  await expect(
    f.authed.mutation(api.conversations.markRead, {
      conversationId: f.conversationId,
    }),
  ).rejects.toThrow("Conversation not found");
  await expect(
    f.authed.mutation(api.conversations.addConversationTag, {
      conversationId: f.conversationId,
      tag: "private",
    }),
  ).rejects.toThrow("Conversation not found");
  await expect(
    f.authed.mutation(api.conversationDeletion.remove, {
      conversationId: f.conversationId,
    }),
  ).rejects.toThrow("Conversation not found");
});

test("assignment change immediately revokes direct access", async () => {
  const f = await restrictedFixture();
  await f.t.run((ctx) =>
    ctx.db.patch(f.conversationId, { assignedUserId: "teammate" }),
  );
  expect(
    await f.authed.query(api.conversations.get, {
      conversationId: f.conversationId,
    }),
  ).not.toBeNull();
  await f.t.run((ctx) =>
    ctx.db.patch(f.conversationId, { assignedUserId: undefined }),
  );
  expect(
    await f.authed.query(api.conversations.get, {
      conversationId: f.conversationId,
    }),
  ).toBeNull();
});

test("restricted member cannot send replies or generate summaries for another member's chat", async () => {
  const f = await restrictedFixture();
  await expect(
    f.authed.action(api.chat.inboxActions.sendReply, {
      conversationId: f.conversationId,
      content: "Unauthorized reply",
    }),
  ).rejects.toThrow("Conversation not found");
  await expect(
    f.authed.action(api.chat.inboxActions.generateThreadSummary, {
      conversationId: f.conversationId,
    }),
  ).rejects.toThrow("Conversation not found");
  await expect(
    f.authed.action(api.whatsappSend.sendText, {
      conversationId: f.conversationId,
      content: "Unauthorized reply",
    }),
  ).rejects.toThrow("Conversation not found");
});

test("restricted member cannot use legacy Instagram or Messenger sends", async () => {
  const f = await restrictedFixture();
  for (const sendText of [
    api.instagramSend.sendText,
    api.messengerSend.sendText,
  ]) {
    await expect(
      f.authed.action(sendText, {
        conversationId: f.conversationId,
        content: "Unauthorized reply",
      }),
    ).rejects.toThrow("Conversation not found");
  }
});

test("partner role permissions reject replies, assignments and tags even on assigned chats", async () => {
  const f = await restrictedFixture();
  await f.t.run(async (ctx) => {
    await ctx.db.patch(f.conversationId, { assignedUserId: "teammate" });
    await ctx.db.patch(f.teamId, { memberPermissions: ["chats:read"] });
  });
  await expect(
    f.authed.action(api.chat.inboxActions.sendReply, {
      conversationId: f.conversationId,
      content: "Blocked reply",
    }),
  ).rejects.toThrow("Forbidden");
  await expect(
    f.authed.mutation(api.conversations.setConversationLeadOwner, {
      conversationId: f.conversationId,
      workosUserId: "teammate",
    }),
  ).rejects.toThrow("Forbidden");
  await expect(
    f.authed.mutation(api.conversations.addConversationTag, {
      conversationId: f.conversationId,
      tag: "Blocked tag",
    }),
  ).rejects.toThrow("Forbidden");
  await expect(
    f.authed.mutation(api.conversations.removeConversationTag, {
      conversationId: f.conversationId,
      tag: "Blocked tag",
    }),
  ).rejects.toThrow("Forbidden");
});
