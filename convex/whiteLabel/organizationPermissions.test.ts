import { convexTest } from "convex-test";
import { makeFunctionReference } from "convex/server";
import { expect, test } from "vitest";
import schema from "../schema";
import { ensureUserAccount } from "../teamHelpers";
import { Permission } from "../../shared/permissions";

const modules = import.meta.glob("/convex/**/*.ts");
const get = makeFunctionReference<"query">(
  "whiteLabel/organizationPermissions:get",
);
const update = makeFunctionReference<"mutation">(
  "whiteLabel/organizationPermissions:update",
);

async function setup() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const userId = await ensureUserAccount(ctx, {
      workosUserId: "partner",
      email: "partner@example.com",
    });
    const now = Date.now();
    const partnerId = await ctx.db.insert("whiteLabelPartners", {
      name: "Partner",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("whiteLabelPartnerAccess", {
      partnerId,
      workosUserId: "partner",
      role: "owner",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    const teamId = await ctx.db.insert("teams", {
      type: "organizational",
      name: "Customer",
      ownerId: userId,
      createdAt: now,
      updatedAt: now,
    });
    const partnerOrganizationId = await ctx.db.insert(
      "whiteLabelPartnerOrganizations",
      {
        partnerId,
        teamId,
        status: "active",
        createdByUserId: userId,
        createdAt: now,
        updatedAt: now,
      },
    );
    return { userId, teamId, partnerOrganizationId, partnerId };
  });
  return {
    t,
    client: t.withIdentity({
      subject: "partner",
      email: "partner@example.com",
    }),
    ...ids,
  };
}

test("partner edits only their customer organization and preserves owner permissions", async () => {
  const { t, client, teamId, partnerOrganizationId } = await setup();
  await t.run((ctx) =>
    ctx.db.patch(teamId, { ownerPermissions: [Permission.FULL_CONTROL] }),
  );
  await client.mutation(update, {
    partnerOrganizationId,
    adminPermissions: [Permission.CHATS_READ],
    memberPermissions: [Permission.CHATS_READ, Permission.CHATS_REPLY],
    memberAssignedChatsOnly: true,
  });
  expect(await client.query(get, { partnerOrganizationId })).toMatchObject({
    memberPermissions: expect.arrayContaining([
      Permission.CHATS_READ,
      Permission.CHATS_REPLY,
    ]),
    memberAssignedChatsOnly: true,
  });
  const team = await t.run((ctx) => ctx.db.get(teamId));
  expect(team?.ownerPermissions).toEqual([Permission.FULL_CONTROL]);
  await client.mutation(update, {
    partnerOrganizationId,
    adminPermissions: [],
    memberPermissions: [],
    memberAssignedChatsOnly: false,
  });
  expect(await client.query(get, { partnerOrganizationId })).toMatchObject({
    memberPermissions: [],
    memberAssignedChatsOnly: false,
  });
});

test("another partner cannot read or change an organization's permissions", async () => {
  const { t, client, partnerOrganizationId } = await setup();
  await t.run(async (ctx) => {
    const organization = await ctx.db.get(partnerOrganizationId);
    const now = Date.now();
    const otherPartnerId = await ctx.db.insert("whiteLabelPartners", {
      name: "Other",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(organization!._id, { partnerId: otherPartnerId });
  });
  await expect(client.query(get, { partnerOrganizationId })).rejects.toThrow(
    "Customer organization not found",
  );
  await expect(
    client.mutation(update, {
      partnerOrganizationId,
      adminPermissions: [],
      memberPermissions: [],
      memberAssignedChatsOnly: true,
    }),
  ).rejects.toThrow("Customer organization not found");
});

test("rejects unknown and owner-only grants", async () => {
  const { client, partnerOrganizationId } = await setup();
  for (const permission of [
    "made-up",
    Permission.FULL_CONTROL,
    Permission.PERMISSIONS_MANAGE,
  ]) {
    await expect(
      client.mutation(update, {
        partnerOrganizationId,
        adminPermissions: [],
        memberPermissions: [permission],
        memberAssignedChatsOnly: false,
      }),
    ).rejects.toThrow("Permission is unavailable");
  }
});

test("accounts without partner access cannot read or edit permissions", async () => {
  const { t, partnerOrganizationId } = await setup();
  await t.run((ctx) =>
    ensureUserAccount(ctx, {
      workosUserId: "ordinary",
      email: "ordinary@example.com",
    }),
  );
  const ordinary = t.withIdentity({
    subject: "ordinary",
    email: "ordinary@example.com",
  });
  await expect(ordinary.query(get, { partnerOrganizationId })).rejects.toThrow(
    "Partner access is unavailable",
  );
  await expect(
    ordinary.mutation(update, {
      partnerOrganizationId,
      adminPermissions: [],
      memberPermissions: [],
      memberAssignedChatsOnly: true,
    }),
  ).rejects.toThrow("Partner access is unavailable");
});

test("retains built-in role requirements and rejects grants unavailable to members", async () => {
  const { client, partnerOrganizationId } = await setup();
  expect(await client.query(get, { partnerOrganizationId })).toMatchObject({
    memberAssignedChatsOnly: false,
  });
  await expect(
    client.mutation(update, {
      partnerOrganizationId,
      adminPermissions: [],
      memberPermissions: [Permission.ANALYTICS_READ],
      memberAssignedChatsOnly: false,
    }),
  ).rejects.toThrow("Permission is unavailable for member");
  await client.mutation(update, {
    partnerOrganizationId,
    adminPermissions: [],
    memberPermissions: [],
    memberAssignedChatsOnly: false,
  });
  const settings = await client.query(get, { partnerOrganizationId });
  expect(settings.adminPermissions).toContain(Permission.AGENTS_CREATE);
  expect(settings.memberPermissions).not.toContain(Permission.ANALYTICS_READ);
});

test("editing partner permissions leaves ordinary organizations unchanged", async () => {
  const { t, client, partnerOrganizationId, userId } = await setup();
  const ordinaryTeamId = await t.run((ctx) =>
    ctx.db.insert("teams", {
      type: "organizational",
      name: "Ordinary Kilobot organization",
      ownerId: userId,
      adminPermissions: [Permission.KB_READ],
      memberPermissions: [Permission.CHATS_READ],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }),
  );
  const before = await t.run((ctx) => ctx.db.get(ordinaryTeamId));
  await client.mutation(update, {
    partnerOrganizationId,
    adminPermissions: [],
    memberPermissions: [],
    memberAssignedChatsOnly: true,
  });
  expect(await t.run((ctx) => ctx.db.get(ordinaryTeamId))).toEqual(before);
});
