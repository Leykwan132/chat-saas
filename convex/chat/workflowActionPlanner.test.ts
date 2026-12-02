import { expect, test, vi } from "vitest";

import type { ActionCtx } from "../_generated/server";
import {
  buildWorkflowActionPlannerSystemPrompt,
  buildWorkflowDecisionRequest,
  generateWorkflowActionPlan,
  reconcileWorkflowDecisionAnswers,
  retryWorkflowActionPlanGeneration,
  shouldRunWorkflowActionPlanner,
  workflowActionPlanSchema,
} from "./workflowActionPlanner";

import {
  workflowContext,
  scoredWorkflowContext,
} from "./workflowActionPlannerTestFixtures";

test("runs when workflow has executable media or Send message actions", () => {
  expect(shouldRunWorkflowActionPlanner(null)).toBe(false);
  expect(
    shouldRunWorkflowActionPlanner({ ...workflowContext, nodes: [] }),
  ).toBe(false);
  expect(
    shouldRunWorkflowActionPlanner({
      ...workflowContext,
      nodes: [workflowContext.nodes[1]!],
    }),
  ).toBe(true);
  expect(shouldRunWorkflowActionPlanner(workflowContext)).toBe(true);
});

test("builds a planner prompt with definitive action payloads", () => {
  const prompt = buildWorkflowActionPlannerSystemPrompt(workflowContext);

  expect(prompt).toContain("structured workflow action planner");
  expect(prompt).toContain("mediaNodeIdsToSend");
  expect(prompt).toContain("video-node-id");
  expect(prompt).toContain("Arden Heights Type B.mp4");
  expect(prompt).toContain("Welcome to Sena Residence.");
  expect(prompt).toContain("will be sent automatically");
  expect(prompt).toContain("will be sent exactly as configured");
  expect(prompt).toContain("Do not return media URLs");
  expect(prompt).toContain(
    "Do not decide or describe the customer-visible reply",
  );
  expect(prompt).toContain("Do not make factual claims about bookings");
  expect(prompt).toContain("responseLanguage");
  expect(prompt).toContain(
    "Detect the language of the latest user message and set responseLanguage",
  );
  expect(prompt).toContain("Example outputs");
  expect(prompt).toContain('"mediaNodeIdsToSend": ["jn7abc123"]');
  expect(prompt).toContain('"workflowMatches": []');
  expect(prompt).not.toContain("https://cdn.example.com/type-b-video.mp4");
});

test("validates planner output with a fixed schema", () => {
  const plan = workflowActionPlanSchema.parse({
    workflowMatches: [
      {
        matched: true,
        nodeId: "video-node-id",
        nodeKind: "sendImage",
        nodeTitle: "Send Type B video",
      },
    ],
    mediaNodeIdsToSend: ["video-node-id"],
    responseLanguage: "English",
  });

  expect(plan.mediaNodeIdsToSend).toEqual(["video-node-id"]);
  expect(plan.responseLanguage).toBe("English");
  expect(() =>
    workflowActionPlanSchema.parse({
      workflowMatches: [],
      responseLanguage: "English",
    }),
  ).toThrow();
});

test("builds binary JEV decisions for every non-start ready workflow node", () => {
  const request = buildWorkflowDecisionRequest(
    "I want to book the Test service.",
    scoredWorkflowContext,
  );

  expect(request.model).toBe("typesafe/jev-1.13");
  expect(request.state).toBe("I want to book the Test service.");
  expect(request.questions).toMatchObject({
    sendTypeBVideo: {
      type: "noul",
      criteria: {
        true: expect.stringContaining("Send Type B video"),
        false: expect.stringContaining("Send Type B video"),
      },
      instructions: expect.stringContaining("Send Type B video"),
    },
    sendGreeting: {
      type: "noul",
      criteria: {
        true: expect.stringContaining("Send greeting"),
        false: expect.stringContaining("Send greeting"),
      },
      instructions: expect.stringContaining("Send greeting"),
    },
    bookAppointment: {
      type: "noul",
      criteria: {
        true: expect.stringContaining("Book appointment"),
        false: expect.stringContaining("Book appointment"),
      },
      instructions: expect.stringContaining("Test service (30 minutes)"),
    },
  });
  expect(Object.keys(request.questions)).toEqual([
    "sendTypeBVideo",
    "sendGreeting",
    "bookAppointment",
  ]);
});

test("suffixes duplicate workflow node titles in JEV question keys", () => {
  const request = buildWorkflowDecisionRequest("Send it.", {
    ...workflowContext,
    nodes: workflowContext.nodes.map((node) => ({
      ...node,
      title: "Send item",
    })),
  });

  expect(Object.keys(request.questions)).toEqual(["sendItem", "sendItem2"]);
});

test("runs JEV decisions when a ready workflow has only a booking node", async () => {
  await expect(
    generateWorkflowActionPlan(
      {} as ActionCtx,
      "thread-id",
      {},
      {
        ...scoredWorkflowContext,
        nodes: [scoredWorkflowContext.nodes[3]!],
      },
    ),
  ).rejects.toThrow("ctx.runQuery is not a function");
});

test("selects every JEV yes probability at or above 0.8", () => {
  const result = reconcileWorkflowDecisionAnswers(
    {
      sendTypeBVideo: { noul: 0.6 },
      sendGreeting: { noul: 0.91 },
      bookAppointment: { noul: 0.87 },
    },
    scoredWorkflowContext,
  );

  expect(result).toEqual({
    selectedNodeIds: ["message-node-id", "booking-node-id"],
    decisions: [
      { nodeId: "video-node-id", noul: 0.6, matched: false },
      { nodeId: "message-node-id", noul: 0.91, matched: true },
      { nodeId: "booking-node-id", noul: 0.87, matched: true },
    ],
  });
});

test("retries malformed structured output up to the configured limit", async () => {
  const malformedOutputError = Object.defineProperty(
    new Error("could not parse the response"),
    Symbol.for("vercel.ai.error.AI_NoObjectGeneratedError"),
    { value: true },
  );
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});

  try {
    let successfulAttempts = 0;
    const result = await retryWorkflowActionPlanGeneration(async () => {
      successfulAttempts += 1;
      if (successfulAttempts < 3) throw malformedOutputError;
      return "valid plan";
    }, 2);

    expect(result).toBe("valid plan");
    expect(successfulAttempts).toBe(3);

    let exhaustedAttempts = 0;
    await expect(
      retryWorkflowActionPlanGeneration(async () => {
        exhaustedAttempts += 1;
        throw malformedOutputError;
      }, 2),
    ).rejects.toBe(malformedOutputError);
    expect(exhaustedAttempts).toBe(3);
  } finally {
    warning.mockRestore();
  }
});

test("does not retry unrelated planner failures", async () => {
  let attempts = 0;
  const providerError = new Error("provider rejected request");

  await expect(
    retryWorkflowActionPlanGeneration(async () => {
      attempts += 1;
      throw providerError;
    }),
  ).rejects.toBe(providerError);
  expect(attempts).toBe(1);
});

test("describes each workflow action plan schema item", () => {
  const matchSchema = workflowActionPlanSchema.shape.workflowMatches.element;

  expect(workflowActionPlanSchema.shape.workflowMatches.description).toContain(
    "workflow action node",
  );
  expect(matchSchema.shape.matched.description).toContain("Always true");
  expect(matchSchema.shape.nodeId.description).toContain(
    "exact Workflow Runtime node ID",
  );
  expect(matchSchema.shape.nodeKind.description).toContain("kind");
  expect(matchSchema.shape.nodeTitle.description).toContain("title");
  expect(
    workflowActionPlanSchema.shape.mediaNodeIdsToSend.description,
  ).toContain("Node IDs");
  expect(workflowActionPlanSchema.shape.responseLanguage.description).toContain(
    "latest user message",
  );
});
