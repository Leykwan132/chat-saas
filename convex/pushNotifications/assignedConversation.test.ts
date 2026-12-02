import { afterEach, expect, test, vi } from "vitest";
import { internal } from "../_generated/api";
import { pushFixture } from "../../tests/pushNotificationsFixture";
import { queuePushDelivery } from "./dispatch";
import { telegramNotificationWorkpool } from "../telegramNotifications/pool";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test("queued push notifications recheck partner member conversation assignment at delivery", async () => {
  vi.spyOn(telegramNotificationWorkpool, "enqueueAction").mockResolvedValue(
    "work" as never,
  );
  const { t, userId, teamId, agentId, subscriptionId } = await pushFixture();
  const conversationId = await t.run(async (ctx) => {
    await ctx.db.patch(teamId, {
      type: "organizational",
      workosOrgId: "partner-org",
    });
    await ctx.db.patch(agentId, { orgId: "partner-org" });
    const membership = await ctx.db
      .query("teamMemberships")
      .withIndex("by_userId_and_teamId", (q) =>
        q.eq("userId", userId).eq("teamId", teamId),
      )
      .unique();
    await ctx.db.patch(membership!._id, { role: "member" });
    const partnerId = await ctx.db.insert("whiteLabelPartners", {
      name: "Partner",
      status: "active",
      createdAt: 1,
      updatedAt: 1,
    });
    await ctx.db.insert("whiteLabelPartnerOrganizations", {
      partnerId,
      teamId,
      status: "active",
      createdByUserId: userId,
      memberAssignedChatsOnly: true,
      createdAt: 1,
      updatedAt: 1,
    });
    const conversationId = await ctx.db.insert("conversations", {
      orgId: "partner-org",
      service: "whatsapp",
      orgAddress: "org",
      contactAddress: "customer",
      assignedUserId: "other",
      status: "open",
      threadId: "thread",
      assignToAiAgent: false,
      lastMessageAt: 1,
      unreadCount: 1,
      createdAt: 1,
      updatedAt: 1,
    });
    await queuePushDelivery(ctx, subscriptionId, {
      kind: "humanEscalation",
      eventKey: `escalation:${conversationId}:1`,
      title: "Help",
      body: "Open inbox",
      path: "/dashboard/inbox",
    });
    return conversationId;
  });
  const [delivery] = await t.run((ctx) =>
    ctx.db.query("pushDeliveries").collect(),
  );
  const read = () =>
    t.query(internal.pushNotifications.delivery.get, {
      deliveryId: delivery._id,
      kind: "humanEscalation",
    });
  expect(await read()).toBeNull();
  await t.run((ctx) =>
    ctx.db.patch(conversationId, { assignedUserId: "push-owner" }),
  );
  expect(await read()).not.toBeNull();
  await t.run((ctx) =>
    ctx.db.patch(conversationId, { assignedUserId: undefined }),
  );
  expect(await read()).toBeNull();
});
