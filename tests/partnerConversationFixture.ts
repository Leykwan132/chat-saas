import { manualEscalationFixture } from "./manualEscalationFixture";
import { upsertInboxConversationSummary } from "../convex/inboxConversationSummary";

export async function signedPartnerFixture() {
  const f = await manualEscalationFixture();
  const records = await f.t.run(async (ctx) => {
    const team = await ctx.db.get(f.teamId);
    const now = Date.now();
    const partnerId = await ctx.db.insert("whiteLabelPartners", {
      name: "Partner",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("whiteLabelPartnerDomains", {
      partnerId,
      hostname: "chat.partner.example",
      status: "active",
      setupState: "connected",
      createdAt: now,
      updatedAt: now,
    });
    const partnerOrganizationId = await ctx.db.insert(
      "whiteLabelPartnerOrganizations",
      {
        partnerId,
        teamId: f.teamId,
        status: "active",
        memberAssignedChatsOnly: true,
        createdByUserId: team!.ownerId!,
        createdAt: now,
        updatedAt: now,
      },
    );
    const accountId = await ctx.db.insert(
      "whiteLabelPartnerOrganizationAccounts",
      {
        partnerOrganizationId,
        workosUserId: "teammate",
        email: "teammate@example.com",
        workosOrganizationMembershipId: "membership",
        role: "member",
        status: "active",
        createdAt: now,
        updatedAt: now,
      },
    );
    const original = await ctx.db.get(f.conversationId);
    const { _id, _creationTime, ...conversation } = original!;
    const otherId = await ctx.db.insert("conversations", {
      ...conversation,
      assignedUserId: "someone-else",
      threadId: "other-thread",
    });
    const unassignedId = await ctx.db.insert("conversations", {
      ...conversation,
      assignedUserId: undefined,
      threadId: "unassigned-thread",
    });
    await upsertInboxConversationSummary(ctx, otherId);
    await upsertInboxConversationSummary(ctx, unassignedId);
    return {
      partnerId,
      partnerOrganizationId,
      accountId,
      otherId,
      unassignedId,
    };
  });
  const member = f.t.withIdentity({
    subject: "teammate",
    email: "teammate@example.com",
    issuer: "https://test.convex.site/partner-auth",
    orgId: "org",
    surface: "partner",
    hostname: "chat.partner.example",
    partnerId: records.partnerId,
    partnerOrganizationId: records.partnerOrganizationId,
    role: "admin",
    permissions: ["full-control"],
  });
  return { ...f, ...records, member };
}
