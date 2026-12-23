import { convexTest } from "convex-test";
import { v } from "convex/values";
import { afterEach, vi, beforeAll } from "vitest";
import schema from "../convex/schema";
import workpoolSchema from "../node_modules/@convex-dev/workpool/dist/component/schema.js";
import agentSchema from "../node_modules/@convex-dev/agent/dist/component/schema.js";
import stripeSchema from "../node_modules/@convex-dev/stripe/dist/component/schema.js";
import aggregateSchema from "../node_modules/@convex-dev/aggregate/dist/component/schema.js";

beforeAll(() => {
  process.env.STRIPE_PRICE_STARTER_MONTHLY = "price_starter_monthly";
  process.env.STRIPE_PRICE_STARTER_ANNUAL = "price_starter_annual";
  process.env.STRIPE_PRICE_GROWTH_MONTHLY = "price_growth_monthly";
  process.env.STRIPE_PRICE_GROWTH_ANNUAL = "price_growth_annual";
  process.env.STRIPE_PRICE_BUSINESS_MONTHLY = "price_business_monthly";
  process.env.STRIPE_PRICE_BUSINESS_ANNUAL = "price_business_annual";
  process.env.STRIPE_PRICE_EXTRA_CREDITS_2000 = "price_extra_credits_2000";
  process.env.STRIPE_PRICE_EXTRA_CREDITS_5000 = "price_extra_credits_5000";
  process.env.STRIPE_PRICE_EXTRA_CREDITS_15000 = "price_extra_credits_15000";
});

afterEach(() => {
  vi.useRealTimers();
});

const { mockModel, internalAction } = await vi.hoisted(async () => {
  const agent = await import("@convex-dev/agent");
  const server = await import("../convex/_generated/server");
  return { mockModel: agent.mockModel, internalAction: server.internalAction };
});

vi.mock("../convex/llm/openRouter", () => {
  const workflowActionPlanJson = JSON.stringify({
    workflowMatches: [],
    mediaNodeIdsToSend: [],
    responseLanguage: "English",
  });
  const reply = "Mock response";
  return {
    openRouterModel: () => {
      return mockModel({
        doGenerate: async (options?: {
          responseFormat?: { type?: string };
        }) => ({
          content: [
            {
              type: "text",
              text:
                options?.responseFormat?.type === "json"
                  ? workflowActionPlanJson
                  : reply,
            },
          ],
          finishReason: { unified: "stop", raw: "stop" },
          usage: {
            inputTokens: {
              total: 3,
              noCache: 3,
              cacheRead: 0,
              cacheWrite: 0,
            },
            outputTokens: {
              total: 10,
              text: 10,
              reasoning: 0,
            },
          },
          warnings: [],
        }),
      });
    },
  };
});

vi.mock("../convex/chat/inboxActions", () => {
  const channelMediaItemValidator = v.object({
    url: v.string(),
    mediaType: v.string(),
    filename: v.optional(v.string()),
  });
  return {
    internalSendAiReply: internalAction({
      args: {
        conversationId: v.id("conversations"),
        content: v.string(),
        mediaUrls: v.array(v.string()),
        mediaItems: v.optional(v.array(channelMediaItemValidator)),
        allowHumanAgentTag: v.optional(v.boolean()),
      },
      handler: async () => {
        return {
          ok: true,
          textExternalId: "mock-external-id",
        };
      },
    }),
    internalSendAiReplyMessages: internalAction({
      args: {
        conversationId: v.id("conversations"),
        contents: v.array(v.string()),
        mediaUrls: v.array(v.string()),
        mediaItems: v.optional(v.array(channelMediaItemValidator)),
        allowHumanAgentTag: v.optional(v.boolean()),
      },
      handler: async (_ctx, args) => {
        throw new Error("WhatsApp unavailable");
      },
    }),
    internalSendMetaTypingOn: internalAction({
      args: {
        conversationId: v.id("conversations"),
        messageExternalId: v.optional(v.string()),
      },
      handler: async () => ({ ok: true }),
    }),
    internalSendMetaTypingOff: internalAction({
      args: {
        conversationId: v.id("conversations"),
      },
      handler: async () => ({ ok: true }),
    }),
  };
});

export function createReplyFixture(
  modules: Record<string, () => Promise<unknown>>,
) {
  const t = convexTest(schema, modules);

  t.registerComponent("stripe", stripeSchema, {
    public: () =>
      import("../node_modules/@convex-dev/stripe/dist/component/public.js"),
    private: () =>
      import("../node_modules/@convex-dev/stripe/dist/component/private.js"),
    "_generated/server": () =>
      import("../node_modules/@convex-dev/stripe/dist/component/_generated/server.js"),
  });

  const mockWorkpool = {
    complete: () =>
      import("../node_modules/@convex-dev/workpool/dist/component/complete.js"),
    config: () =>
      import("../node_modules/@convex-dev/workpool/dist/component/config.js"),
    crons: () =>
      import("../node_modules/@convex-dev/workpool/dist/component/crons.js"),
    danger: () =>
      import("../node_modules/@convex-dev/workpool/dist/component/danger.js"),
    kick: () =>
      import("../node_modules/@convex-dev/workpool/dist/component/kick.js"),
    lib: () =>
      import("../node_modules/@convex-dev/workpool/dist/component/lib.js"),
    logging: () =>
      import("../node_modules/@convex-dev/workpool/dist/component/logging.js"),
    loop: () =>
      import("../node_modules/@convex-dev/workpool/dist/component/loop.js"),
    recovery: () =>
      import("../node_modules/@convex-dev/workpool/dist/component/recovery.js"),
    stats: () =>
      import("../node_modules/@convex-dev/workpool/dist/component/stats.js"),
    worker: () =>
      import("../node_modules/@convex-dev/workpool/dist/component/worker.js"),
    "_generated/server": () =>
      import("../node_modules/@convex-dev/workpool/dist/component/_generated/server.js"),
  };

  t.registerComponent("inboxAiReplyWorkpool", workpoolSchema, mockWorkpool);
  t.registerComponent("metaIndicatorWorkpool", workpoolSchema, mockWorkpool);
  t.registerComponent("threadSummarizerWorkpool", workpoolSchema, mockWorkpool);
  t.registerComponent("conversationLogWorkpool", workpoolSchema, mockWorkpool);

  const mockAggregate = {
    public: () =>
      import("../node_modules/@convex-dev/aggregate/dist/component/public.js"),
    "_generated/server": () =>
      import("../node_modules/@convex-dev/aggregate/dist/component/_generated/server.js"),
  };
  t.registerComponent("analyticsMetrics", aggregateSchema, mockAggregate);
  t.registerComponent("modelLifetimeUsage", aggregateSchema, mockAggregate);
  t.registerComponent("modelMonthlyUsage", aggregateSchema, mockAggregate);
  t.registerComponent("agentMonthlyUsage", aggregateSchema, mockAggregate);
  t.registerComponent("agentCostUsage", aggregateSchema, mockAggregate);
  t.registerComponent("agentTokenUsage", aggregateSchema, mockAggregate);
  t.registerComponent(
    "agentOverviewAiAssistedDaily",
    aggregateSchema,
    mockAggregate,
  );

  t.registerComponent("agent", agentSchema, {
    apiKeys: () =>
      import("../node_modules/@convex-dev/agent/dist/component/apiKeys.js"),
    files: () =>
      import("../node_modules/@convex-dev/agent/dist/component/files.js"),
    messages: () =>
      import("../node_modules/@convex-dev/agent/dist/component/messages.js"),
    streams: () =>
      import("../node_modules/@convex-dev/agent/dist/component/streams.js"),
    threads: () =>
      import("../node_modules/@convex-dev/agent/dist/component/threads.js"),
    users: () =>
      import("../node_modules/@convex-dev/agent/dist/component/users.js"),
    "_generated/server": () =>
      import("../node_modules/@convex-dev/agent/dist/component/_generated/server.js"),
  });
  return t;
}
