import { expect, test } from "vitest";
import { api } from "../_generated/api";
import { signedPartnerFixture } from "../../tests/partnerConversationFixture";

async function customerFixture() {
  const f = await signedPartnerFixture();
  const customerId = await f.t.run(async (ctx) => {
    const now = Date.now();
    const id = await ctx.db.insert("customers", {
      orgId: "org",
      userId: "teammate",
      agentId: f.agentId,
      service: "web",
      contactAddress: "visitor",
      name: "Original customer",
      source: "web",
      tags: [],
      lastConversationId: f.otherId,
      firstSeenAt: now,
      lastSeenAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(f.otherId, { customerId: id });
    return id;
  });
  return { ...f, customerId };
}

test("customer details do not reveal a hidden last conversation or its assignment", async () => {
  const f = await customerFixture();
  const customer = await f.member.query(api.customers.getById, {
    customerId: f.customerId,
  });
  expect(customer?.name).toBe("Original customer");
  expect(customer?.lastConversationId).toBeUndefined();
  expect(customer?.assignedUserId).toBeUndefined();
  expect(customer?.assignedAgentId).toBeUndefined();
});

test("customer deletion cannot delete conversations assigned to someone else", async () => {
  const f = await customerFixture();
  await expect(
    f.member.mutation(api.customers.deleteCustomer, {
      customerId: f.customerId,
    }),
  ).rejects.toThrow("Conversation not found");
  expect(await f.t.run((ctx) => ctx.db.get(f.customerId))).not.toBeNull();
  expect(await f.t.run((ctx) => ctx.db.get(f.otherId))).not.toBeNull();
});

test("explicit hidden conversation context rejects customer edits atomically", async () => {
  const f = await customerFixture();
  await expect(
    f.member.mutation(api.customers.update, {
      customerId: f.customerId,
      conversationId: f.otherId,
      name: "Changed",
    }),
  ).rejects.toThrow("Conversation not found");
  expect((await f.t.run((ctx) => ctx.db.get(f.customerId)))?.name).toBe(
    "Original customer",
  );
});

test("an explicit conversation must belong to the customer being edited", async () => {
  const f = await customerFixture();
  await expect(
    f.member.mutation(api.customers.update, {
      customerId: f.customerId,
      conversationId: f.conversationId,
      name: "Changed",
    }),
  ).rejects.toThrow("Conversation not found");
});

test("ordinary customer fields remain editable without hidden chat context", async () => {
  const f = await customerFixture();
  await f.member.mutation(api.customers.update, {
    customerId: f.customerId,
    notes: "Customer note",
  });
  expect((await f.t.run((ctx) => ctx.db.get(f.customerId)))?.notes).toBe(
    "Customer note",
  );
});

test("turning off assigned-only access preserves customer metadata and deletion", async () => {
  const f = await customerFixture();
  await f.t.run((ctx) =>
    ctx.db.patch(f.partnerOrganizationId, { memberAssignedChatsOnly: false }),
  );
  const customer = await f.member.query(api.customers.getById, {
    customerId: f.customerId,
  });
  expect(customer?.lastConversationId).toBe(f.otherId);
  expect(customer?.assignedUserId).toBe("someone-else");
  await expect(
    f.member.mutation(api.customers.deleteCustomer, {
      customerId: f.customerId,
    }),
  ).resolves.toEqual({ success: true });
});

for (const operation of ["addCustomerTag", "removeCustomerTag"] as const) {
  test(`${operation} rejects hidden conversation context before changing tags`, async () => {
    const f = await customerFixture();
    await expect(
      f.member.mutation(api.customers[operation], {
        customerId: f.customerId,
        conversationId: f.otherId,
        tag: "Important",
      }),
    ).rejects.toThrow("Conversation not found");
    expect((await f.t.run((ctx) => ctx.db.get(f.customerId)))?.tags).toEqual(
      [],
    );
  });

  test(`${operation} requires chat tag permission for visible conversation context`, async () => {
    const f = await customerFixture();
    await f.t.run((ctx) =>
      ctx.db.patch(f.conversationId, { customerId: f.customerId }),
    );
    await expect(
      f.member.mutation(api.customers[operation], {
        customerId: f.customerId,
        conversationId: f.conversationId,
        tag: "Important",
      }),
    ).rejects.toThrow("Forbidden");
    expect((await f.t.run((ctx) => ctx.db.get(f.customerId)))?.tags).toEqual(
      [],
    );
  });
}
