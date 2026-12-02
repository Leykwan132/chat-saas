import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const access = vi.hoisted(() => ({ visible: false }));
vi.mock("./conversationVisibility", () => ({
  canViewConversation: async () => access.visible,
}));
const modules = import.meta.glob("./**/*.ts");

test("calendar details and range hide links and chat-derived fields for inaccessible conversations", async () => {
  const t = convexTest(schema, modules);
  const viewer = t.withIdentity({ subject: "calendar-viewer" });
  await viewer.mutation(api.authUtils.upsertUser, {});
  const eventId = await t.run(async (ctx) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_workosUserId", (q) =>
        q.eq("workosUserId", "calendar-viewer"),
      )
      .unique();
    const team = await ctx.db
      .query("teams")
      .withIndex("by_ownerId_and_type", (q) =>
        q.eq("ownerId", user!._id).eq("type", "personal"),
      )
      .unique();
    const conversationId = await ctx.db.insert("conversations", {
      orgId: "",
      userId: "calendar-viewer",
      service: "whatsapp",
      orgAddress: "org",
      contactAddress: "customer",
      status: "open",
      assignToAiAgent: false,
      threadId: "thread",
      lastMessageAt: 1,
      unreadCount: 0,
      createdAt: 1,
      updatedAt: 1,
    });
    return await ctx.db.insert("calendarEvents", {
      teamId: team!._id,
      title: "Consultation",
      conversationId,
      description: "Private chat notes",
      remarks: "Private remarks",
      customFieldResponses: { request: "Private request" },
      status: "confirmed",
      startAt: 1000,
      endAt: 2000,
      timeZone: "UTC",
      createdBy: user!._id,
      createdAt: 1,
      updatedAt: 1,
    });
  });
  access.visible = false;
  const details = await viewer.query(api.calendarEvents.getAppointmentDetails, {
    eventId,
  });
  expect(details).toMatchObject({ title: "Consultation", collectedFields: {} });
  expect(details?.conversationId).toBeUndefined();
  expect(details?.description).toBeUndefined();
  expect(details?.remarks).toBeUndefined();
  const range = await viewer.query(api.calendarEvents.listForRange, {
    startAt: 0,
    endAt: 3000,
  });
  expect(range[0]).not.toHaveProperty("conversationId");
  expect(range[0]).not.toHaveProperty("description");
  expect(range[0]).not.toHaveProperty("remarks");
  expect(range[0]).not.toHaveProperty("customFieldResponses");
  access.visible = true;
  expect(
    await viewer.query(api.calendarEvents.getAppointmentDetails, { eventId }),
  ).toMatchObject({
    description: "Private chat notes",
    collectedFields: { request: "Private request" },
  });
});
