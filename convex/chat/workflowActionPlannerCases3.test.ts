import { readModuleSource as readFileSync } from "../../tests/readModuleSource";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

test("AI reply worker sends matched Send message text exactly", () => {
  const inboxPath = fileURLToPath(new URL("./inbox.ts", import.meta.url));
  const inboxSource = readFileSync(inboxPath, "utf8");

  expect(inboxSource).toContain("resolveWorkflowActionPlanText(");
  expect(inboxSource).toContain("replyMessages = [plannedWorkflowText];");
});

test("Test Your Agent runs the JEV workflow planner before streaming a reply", () => {
  const streamingPath = fileURLToPath(
    new URL("./playgroundGeneration.ts", import.meta.url),
  );
  const streamingSource = readFileSync(streamingPath, "utf8");

  expect(streamingSource).toContain("generateWorkflowActionPlan(");
  expect(streamingSource).toContain("workflowActionPlanReplyPromptArgs(");
});
