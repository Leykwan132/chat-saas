import { expect, test } from "vitest";
import { internal } from "../_generated/api";
import { fixture, principal } from "../../tests/integrationFixture";

test.each([false, true])(
  "integration reads reject partner organizations with assigned-only set to %s",
  async (memberAssignedChatsOnly) => {
    const { t, ids } = await fixture();
    await t.run(async (ctx) => {
      const partnerId = await ctx.db.insert("whiteLabelPartners", {
        name: "Partner",
        status: "active",
        createdAt: 1,
        updatedAt: 1,
      });
      await ctx.db.insert("whiteLabelPartnerOrganizations", {
        partnerId,
        teamId: ids.teamId,
        status: "active",
        createdByUserId: ids.userId,
        memberAssignedChatsOnly,
        createdAt: 1,
        updatedAt: 1,
      });
    });
    const operations = [
      { operation: "get_connection_context" as const, agentLimit: 10 },
      { operation: "get_agent_snapshot" as const, agentId: ids.agentId },
      {
        operation: "search_conversations" as const,
        agentId: ids.agentId,
        query: "refund",
        limit: 10,
      },
      {
        operation: "get_conversation" as const,
        conversationId: ids.conversationId,
        limit: 10,
      },
    ];
    for (const operation of operations) {
      await expect(
        t.query(internal.integrations.queries.executeRead, {
          principal,
          operation,
        }),
      ).rejects.toThrow("PARTNER_WORKSPACE_UNSUPPORTED");
    }
  },
);
