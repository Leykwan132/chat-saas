import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import schema from "./schema";
import {
  canViewConversation,
  getConversationVisibility,
} from "./conversationVisibility";

const auth = vi.hoisted(() => ({
  orgId: "org",
  userId: "member",
  userDbId: "",
  activeTeamId: "",
}));
vi.mock("./authUtils", () => ({ getAuthContext: async () => auth }));
const modules = import.meta.glob("/convex/**/*.ts");

async function fixture(
  role: "member" | "admin" | "owner",
  enabled = true,
  partner = true,
) {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      workosUserId: "member",
      email: "member@example.com",
      createdAt: now,
      updatedAt: now,
    });
    const teamId = await ctx.db.insert("teams", {
      type: "organizational",
      name: "Customer",
      ownerId: userId,
      workosOrgId: "org",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("teamMemberships", {
      teamId,
      userId,
      role,
      createdAt: now,
    });
    if (partner) {
      const partnerId = await ctx.db.insert("whiteLabelPartners", {
        name: "Partner",
        status: "active",
        createdAt: now,
        updatedAt: now,
      });
      await ctx.db.insert("whiteLabelPartnerOrganizations", {
        partnerId,
        teamId,
        status: "active",
        createdByUserId: userId,
        memberAssignedChatsOnly: enabled,
        createdAt: now,
        updatedAt: now,
      });
    }
    return { userId, teamId };
  });
  auth.userDbId = ids.userId;
  auth.activeTeamId = ids.teamId;
  return t;
}

test("restricted members can only access their assigned conversations", async () => {
  const t = await fixture("member");
  await t.run(async (ctx) => {
    expect(await getConversationVisibility(ctx)).toMatchObject({
      orgId: "org",
      userId: "member",
      assignedUserId: "member",
    });
    expect(
      await canViewConversation(ctx, {
        orgId: "org",
        assignedUserId: "member",
      }),
    ).toBe(true);
    expect(
      await canViewConversation(ctx, { orgId: "org", assignedUserId: "other" }),
    ).toBe(false);
    expect(await canViewConversation(ctx, { orgId: "org" })).toBe(false);
    expect(
      await canViewConversation(ctx, {
        orgId: "another",
        assignedUserId: "member",
      }),
    ).toBe(false);
  });
});

for (const role of ["admin", "owner"] as const) {
  test(`${role} can access the organization's unassigned conversations`, async () => {
    const t = await fixture(role);
    await t.run(async (ctx) => {
      expect(await canViewConversation(ctx, { orgId: "org" })).toBe(true);
    });
  });
}

test("disabled restrictions preserve member access", async () => {
  const t = await fixture("member", false);
  await t.run(async (ctx) => {
    expect(await canViewConversation(ctx, { orgId: "org" })).toBe(true);
  });
});

test("ordinary Kilobot organizations retain member visibility", async () => {
  const t = await fixture("member", true, false);
  await t.run(async (ctx) => {
    expect(
      await canViewConversation(ctx, { orgId: "org", assignedUserId: "other" }),
    ).toBe(true);
  });
});

test("partner members with Inbox disabled cannot read even their own chats", async () => {
  const t = await fixture("member");
  await t.run(async (ctx) => {
    await ctx.db.patch(
      auth.activeTeamId as import("./_generated/dataModel").Id<"teams">,
      { memberPermissions: [] },
    );
    expect(
      await canViewConversation(ctx, {
        orgId: "org",
        assignedUserId: "member",
      }),
    ).toBe(false);
  });
});
