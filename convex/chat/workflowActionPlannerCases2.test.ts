import { readModuleSource as readFileSync } from "../../tests/readModuleSource";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

import {
  buildWorkflowActionPlannerSystemPrompt,
  buildWorkflowActionPlanReplyGuidance,
  hasWorkflowActionMatches,
  resolveWorkflowActionPlanMedia,
  resolveWorkflowActionPlanText,
  workflowActionPlanReplyPromptArgs,
} from "./workflowActionPlanner";
import { reconcileWorkflowActionPlan } from "./workflowActionExecution";
import {
  workflowContext,
  workflowFilenamePrivacyContext,
} from "./workflowActionPlannerTestFixtures";

test("sends every matched media node even when the model omits its send id", () => {
  const mediaItems = resolveWorkflowActionPlanMedia(
    {
      workflowMatches: [
        {
          matched: true,
          nodeId: "video-node-id",
          nodeKind: "sendImage",
          nodeTitle: "Send Type B video",
        },
      ],
      mediaNodeIdsToSend: [],
      responseLanguage: "English",
    },
    workflowContext,
  );

  expect(mediaItems).toEqual([
    {
      nodeId: "video-node-id",
      url: "https://cdn.example.com/type-b-video.mp4",
      mediaType: "video/mp4",
    },
  ]);
});

test("reconciles matched media into the definitive send list", () => {
  const plan = reconcileWorkflowActionPlan(
    {
      workflowMatches: [
        {
          matched: true as const,
          nodeId: "video-node-id",
          nodeKind: "sendImage",
          nodeTitle: "Model supplied title",
        },
      ],
      mediaNodeIdsToSend: [],
      responseLanguage: "English",
    },
    workflowContext,
  );

  expect(plan.mediaNodeIdsToSend).toEqual(["video-node-id"]);
  expect(plan.workflowMatches[0]?.nodeTitle).toBe("Send Type B video");
});

test("resolves matched Send message text exactly as configured", () => {
  const text = resolveWorkflowActionPlanText(
    {
      workflowMatches: [
        {
          matched: true,
          nodeId: "message-node-id",
          nodeKind: "sendText",
          nodeTitle: "Send greeting",
        },
      ],
      mediaNodeIdsToSend: [],
      responseLanguage: "English",
    },
    workflowContext,
  );

  expect(text).toBe("Welcome to Sena Residence.");
});

test("builds final reply guidance with the exact media payload being sent", () => {
  const guidance = buildWorkflowActionPlanReplyGuidance(
    {
      workflowMatches: [
        {
          matched: true,
          nodeId: "video-node-id",
          nodeKind: "sendImage",
          nodeTitle: "Send Type A layout",
        },
      ],
      mediaNodeIdsToSend: [],
      responseLanguage: "English",
    },
    workflowFilenamePrivacyContext,
  );

  expect(guidance).toContain("You must respond in English strictly.");
  expect(guidance).toContain(
    "The backend is sending the selected workflow media now",
  );
  expect(guidance).not.toContain("Type_A_layout.jpg");
  expect(guidance).toContain("Send Type A layout (image/jpeg)");
  expect(guidance).toContain(
    "Never mention uploaded filenames in customer-visible content",
  );
  expect(guidance).toContain(
    "Do not ask whether the customer wants you to send it",
  );
});

test("final reply guidance requires the planner-detected response language", () => {
  const guidance = buildWorkflowActionPlanReplyGuidance(
    {
      workflowMatches: [],
      mediaNodeIdsToSend: [],
      responseLanguage: "Chinese",
    },
    workflowContext,
  );

  expect(guidance).toContain("You must respond in Chinese strictly.");
  expect(guidance).toContain("No workflow media is being sent in this turn.");
});

test("final reply guidance preserves the latest customer language when JEV only decides workflows", () => {
  const guidance = buildWorkflowActionPlanReplyGuidance(
    {
      workflowMatches: [],
      mediaNodeIdsToSend: [],
      responseLanguage: "the latest customer message's language",
    },
    workflowContext,
  );

  expect(guidance).toContain(
    "Respond in the same language as the latest customer message.",
  );
});

test("adds workflow action constraints as context without replacing the agent system prompt", () => {
  const promptArgs = workflowActionPlanReplyPromptArgs(
    { promptMessageId: "message-id" },
    {
      workflowMatches: [],
      mediaNodeIdsToSend: ["video-node-id"],
      responseLanguage: "English",
    },
  );

  expect(promptArgs).toMatchObject({ promptMessageId: "message-id" });
  expect(promptArgs).not.toHaveProperty("system");
  expect(promptArgs.messages).toEqual([
    {
      role: "system",
      content: expect.stringContaining(
        "No workflow media is being sent in this turn",
      ),
    },
  ]);
});

test("builds a language-only planner prompt when no workflow actions exist", () => {
  const prompt = buildWorkflowActionPlannerSystemPrompt(null);

  expect(prompt).toContain("structured reply planner");
  expect(prompt).toContain("workflowMatches: always []");
  expect(prompt).toContain("responseLanguage");
  expect(prompt).toContain(
    "Detect the language of the latest user message and set responseLanguage",
  );
  expect(prompt).toContain("Example outputs");
  expect(prompt).toContain('"workflowMatches": []');
  expect(prompt).not.toContain("Workflow action nodes and definitive payloads");
});

test("hasWorkflowActionMatches requires non-empty workflowMatches", () => {
  expect(
    hasWorkflowActionMatches({
      workflowMatches: [],
      mediaNodeIdsToSend: [],
      responseLanguage: "English",
    }),
  ).toBe(false);
  expect(
    hasWorkflowActionMatches({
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
    }),
  ).toBe(true);
});

test("AI reply worker always runs the planner and injects language into generated replies", () => {
  const inboxPath = fileURLToPath(new URL("./inbox.ts", import.meta.url));
  const inboxSource = readFileSync(inboxPath, "utf8");
  const plannerPath = fileURLToPath(
    new URL("./workflowActionPlanner.ts", import.meta.url),
  );
  const plannerSource = readFileSync(plannerPath, "utf8");

  expect(inboxSource).toContain("generateWorkflowActionPlan(");
  expect(inboxSource).toContain("hasWorkflowActionMatches(");
  expect(inboxSource).toContain("resolveWorkflowActionPlanMedia(");
  expect(inboxSource).toContain(
    "if (hasMatches && plannedWorkflowText !== null)",
  );
  expect(inboxSource).toContain("workflowActionPlanReplyPromptArgs(");
  expect(inboxSource).toContain("const allMediaItems = plannedMediaItems");
  expect(inboxSource).toContain(
    "replyMessages = splitAiReplyMessages(result.text);",
  );
  expect(inboxSource).not.toContain("aiReplyStructuredOutput");
  expect(inboxSource).not.toContain("extractAiReplyOutputMedia(");
  expect(inboxSource).not.toContain("replyMediaItems");
  expect(plannerSource).not.toContain(
    "shouldRunWorkflowActionPlanner(workflowRuntimeContext)",
  );
});
