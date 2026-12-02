import { expect, test } from "vitest";
import { api } from "./_generated/api";
import { signedPartnerFixture } from "../tests/partnerConversationFixture";

test("actual partner authentication restricts inbox lists and direct access despite claimed admin role", async () => {
  const f = await signedPartnerFixture();
  expect(
    await f.member.query(api.conversations.get, {
      conversationId: f.conversationId,
    }),
  ).toMatchObject({ _id: f.conversationId });
  for (const conversationId of [f.otherId, f.unassignedId]) {
    expect(
      await f.member.query(api.conversations.get, { conversationId }),
    ).toBeNull();
    expect(
      await f.member.query(api.messages.listRecentForConversation, {
        conversationId,
      }),
    ).toEqual([]);
    await expect(
      f.member.mutation(api.conversations.markRead, { conversationId }),
    ).rejects.toThrow("Conversation not found");
  }
  const page = await f.member.query(
    api.conversations.listInboxSummariesForCurrentOrg,
    { paginationOpts: { cursor: null, numItems: 20 } },
  );
  expect(page.page.map((summary) => summary.conversationId)).toEqual([
    f.conversationId,
  ]);
});

test("signed partner reads react immediately to assignment and Inbox permission changes", async () => {
  const f = await signedPartnerFixture();
  await f.t.run((ctx) =>
    ctx.db.patch(f.conversationId, { assignedUserId: "someone-else" }),
  );
  expect(
    await f.member.query(api.conversations.get, {
      conversationId: f.conversationId,
    }),
  ).toBeNull();
  await f.t.run(async (ctx) => {
    await ctx.db.patch(f.conversationId, { assignedUserId: "teammate" });
    await ctx.db.patch(f.teamId, { memberPermissions: [] });
  });
  expect(
    await f.member.query(api.conversations.get, {
      conversationId: f.conversationId,
    }),
  ).toBeNull();
  const page = await f.member.query(
    api.conversations.listInboxSummariesForCurrentOrg,
    { paginationOpts: { cursor: null, numItems: 20 } },
  );
  expect(page.page).toEqual([]);
});

test("disabling the organization restriction restores signed member visibility", async () => {
  const f = await signedPartnerFixture();
  await f.t.run((ctx) =>
    ctx.db.patch(f.partnerOrganizationId, { memberAssignedChatsOnly: false }),
  );
  expect(
    await f.member.query(api.conversations.get, { conversationId: f.otherId }),
  ).toMatchObject({ _id: f.otherId });
  expect(
    await f.member.query(api.conversations.get, {
      conversationId: f.unassignedId,
    }),
  ).toMatchObject({ _id: f.unassignedId });
});
