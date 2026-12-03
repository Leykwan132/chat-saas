import { convexTest } from "convex-test";
import { beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import { upsertInboxConversationSummary } from "./inboxConversationSummary";
import {
  upsertInboxChatSearchDocument,
  upsertInboxMessageSearchDocument,
} from "./inboxSearchProjection";

const access = vi.hoisted(() => ({
  assignedUserId: "member" as string | undefined,
  canRead: true,
}));
vi.mock("./conversationVisibility", () => ({
  getConversationVisibility: async () => ({
    orgId: "organization",
    userId: "member",
    assignedUserId: access.assignedUserId,
    canRead: access.canRead,
  }),
}));
vi.mock("./authUtils", () => ({
  getAuthContext: async () => ({ orgId: "organization", userId: "member" }),
}));
const modules = import.meta.glob("./**/*.ts");
beforeEach(() => {
  access.assignedUserId = "member";
  access.canRead = true;
});

async function fixture(
  assignments: (string | undefined)[] = ["member", "other", undefined],
) {
  const t = convexTest(schema, modules);
  const records = await t.run(async (ctx) => {
    const agentId = await ctx.db.insert("agents", {
      name: "Inbox",
      provider: "openrouter",
      model: "test",
      systemPrompt: "Help",
      templateKey: "blank",
      fileSize: 0,
      userId: "owner",
      orgId: "organization",
      createdAt: 1,
      updatedAt: 1,
    });
    const channelId = await ctx.db.insert("channels", {
      orgId: "organization",
      service: "whatsapp",
      phoneNumberId: "phone",
      status: "connected",
      connectedByUserId: "owner",
      conversationCount: 3,
      createdAt: 1,
      updatedAt: 1,
    });
    const conversations = [];
    for (const [index, assignedUserId] of assignments.entries()) {
      const conversationId = await ctx.db.insert("conversations", {
        orgId: "organization",
        service: "whatsapp",
        channelId,
        orgAddress: "business",
        contactAddress: String(index),
        contactName: "Customer",
        assignedAgentId: agentId,
        assignedUserId,
        status: "requires_user_input",
        threadId: `thread-${index}`,
        assignToAiAgent: false,
        lastMessageAt: index + 1,
        unreadCount: 1,
        createdAt: 1,
        updatedAt: 1,
      });
      const messageId = await ctx.db.insert("messages", {
        orgId: "organization",
        conversationId,
        channelId,
        service: "whatsapp",
        orgAddress: "business",
        contactAddress: String(index),
        direction: "incoming",
        contentType: "text",
        content: "Need appointment",
        createdAt: index + 1,
      });
      await upsertInboxConversationSummary(ctx, conversationId);
      await upsertInboxChatSearchDocument(ctx, conversationId);
      await upsertInboxMessageSearchDocument(ctx, messageId);
      conversations.push(conversationId);
    }
    return { agentId, conversations };
  });
  return { t, ...records };
}

test("restricted lists contain only assigned conversations including escalation pages", async () => {
  const { t, agentId, conversations } = await fixture();
  for (const escalatedOnly of [false, true]) {
    const result = await t.query(
      api.conversations.listInboxSummariesForCurrentOrg,
      {
        agentId,
        escalatedOnly,
        paginationOpts: { cursor: null, numItems: 20 },
      },
    );
    expect(result.page.map((row) => row.conversationId)).toEqual([
      conversations[0],
    ]);
  }
  access.assignedUserId = undefined;
  const unrestricted = await t.query(
    api.conversations.listInboxSummariesForCurrentOrg,
    { paginationOpts: { cursor: null, numItems: 20 } },
  );
  expect(unrestricted.page).toHaveLength(3);
});

test("restricted contact and message searches hide other and unassigned conversations", async () => {
  const { t, agentId, conversations } = await fixture();
  const chats = await t.query(api.inboxSearch.searchChatsForCurrentOrg, {
    agentId,
    searchQuery: "customer",
  });
  expect(chats.map((row) => row.conversationId)).toEqual([conversations[0]]);
  const messages = await t.query(api.inboxSearch.searchMessagesForCurrentOrg, {
    agentId,
    searchQuery: "appointment",
    paginationOpts: { cursor: null, numItems: 20 },
  });
  expect(messages.page.map((row) => row.conversationId)).toEqual([
    conversations[0],
  ]);
  const pages = await t.query(api.inboxSearch.searchChatPagesForCurrentOrg, {
    agentId,
    searchQuery: "customer",
    paginationOpts: { cursor: null, numItems: 20 },
  });
  expect(pages.page.map((row) => row.conversationId)).toEqual([
    conversations[0],
  ]);
});

test("restricted counters return assignment-scoped totals only after backfill", async () => {
  const { t, agentId } = await fixture();
  expect(
    await t.query(api.inboxEscalationCounts.getSidebarCounts, { agentId }),
  ).toBeNull();
  await t.mutation(internal.inboxEscalationCounts.backfill, { cursor: null });
  expect(
    await t.query(api.inboxEscalationCounts.getSidebarCounts, { agentId }),
  ).toMatchObject({
    all: 1,
    unread: 1,
    escalated: 1,
    assigned_me: 1,
    unassigned: 0,
  });
  expect(
    await t.query(api.inboxEscalationCounts.getForCurrentOrg, { agentId }),
  ).toBe(1);
});

test("stale search and list summaries cannot expose a reassigned conversation", async () => {
  const { t, agentId, conversations } = await fixture();
  await t.run((ctx) =>
    ctx.db.patch(conversations[0], { assignedUserId: "other" }),
  );
  const chats = await t.query(api.inboxSearch.searchChatsForCurrentOrg, {
    agentId,
    searchQuery: "customer",
  });
  expect(chats).toEqual([]);
  const result = await t.query(
    api.conversations.listInboxSummariesForCurrentOrg,
    { agentId, paginationOpts: { cursor: null, numItems: 20 } },
  );
  expect(result.page).toEqual([]);
});

test("hidden contact matches do not consume the five-result limit", async () => {
  const { t, agentId, conversations } = await fixture([
    "other",
    "other",
    "other",
    "other",
    "other",
    "other",
    "member",
  ]);
  const result = await t.query(api.inboxSearch.searchChatsForCurrentOrg, {
    agentId,
    searchQuery: "customer",
  });
  expect(result.map((row) => row.conversationId)).toEqual([conversations[6]]);
});

test("disabled Inbox permission blocks list, search, and counters", async () => {
  const { t, agentId } = await fixture();
  access.canRead = false;
  const page = await t.query(
    api.conversations.listInboxSummariesForCurrentOrg,
    { agentId, paginationOpts: { cursor: null, numItems: 20 } },
  );
  expect(page.page).toEqual([]);
  const search = await t.query(api.inboxSearch.searchChatsForCurrentOrg, {
    agentId,
    searchQuery: "customer",
  });
  expect(search).toEqual([]);
  await t.mutation(internal.inboxEscalationCounts.backfill, { cursor: null });
  expect(
    await t.query(api.inboxEscalationCounts.getForCurrentOrg, { agentId }),
  ).toBe(0);
  expect(
    await t.query(api.inboxEscalationCounts.getSidebarCounts, { agentId }),
  ).toBeNull();
});
