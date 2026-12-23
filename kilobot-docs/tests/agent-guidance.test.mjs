import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

const docsDirectory = fileURLToPath(new URL("../docs/", import.meta.url));
function readGuide(relativePath) {
  return readFileSync(`${docsDirectory}${relativePath}`, "utf8");
}

test("Agent Setup and Knowledge Base explain source best practices", () => {
  const agentSetup = readGuide("build-your-agent/agent-setup.mdx");
  const knowledgeBase = readGuide("build-your-agent/knowledge-base.mdx");

  assert.ok(agentSetup.includes("## Best practice"));
  assert.ok(
    agentSetup.includes("Put durable business facts in the Knowledge Base"),
  );
  assert.ok(
    agentSetup.indexOf("## Best practice") <
      agentSetup.indexOf("## Common problems"),
  );
  assert.ok(knowledgeBase.includes("## Best practice"));
  assert.ok(knowledgeBase.includes("### Convert PDFs to text"));
  assert.ok(
    knowledgeBase.indexOf("## Best practice") <
      knowledgeBase.indexOf("## Common problems"),
  );
  assert.ok(knowledgeBase.includes("add that text as a source"));
  assert.ok(knowledgeBase.includes("not 100% accurate"));
  assert.ok(knowledgeBase.includes("The model answer has not updated"));
  assert.ok(knowledgeBase.includes("The answer is not fixed"));
  assert.ok(knowledgeBase.includes("subject to summarization by the model"));
  assert.ok(knowledgeBase.includes("## Limits"));
  assert.ok(
    knowledgeBase.includes(
      "| Plan | Knowledge Base limit | Supported sources |",
    ),
  );
  assert.ok(
    knowledgeBase.includes(
      "| Free | 400 KB per agent | Web, Files, Text, Q&A |",
    ),
  );
  assert.ok(
    knowledgeBase.includes(
      "| Starter | 5 MB per agent | Web, Files, Text, Q&A |",
    ),
  );
  assert.ok(
    knowledgeBase.includes(
      "| Growth | 20 MB per agent | Web, Files, Text, Q&A |",
    ),
  );
  assert.ok(
    knowledgeBase.includes(
      "| Business | 40 MB per agent | Web, Files, Text, Q&A |",
    ),
  );
  assert.ok(
    knowledgeBase.includes("| Enterprise | Custom per agent | Custom |"),
  );
  assert.ok(
    knowledgeBase.indexOf("## Best practice") <
      knowledgeBase.indexOf("## Limits"),
  );
  assert.ok(
    knowledgeBase.indexOf("## Limits") <
      knowledgeBase.indexOf("## Common problems"),
  );
});

test("Agent Setup keeps model and trigger guidance focused", () => {
  const source = readGuide("build-your-agent/agent-setup.mdx");

  assert.ok(source.includes("## Three core concepts"));
  assert.ok(source.includes("| Concept | Use case | Example |"));
  assert.ok(source.includes("## Supported models"));
  assert.ok(
    source.includes(
      "| Model | Recommended language | Advantage | Disadvantage |",
    ),
  );
  assert.ok(source.includes("Ilmu Mini V3.3"));
  assert.ok(source.includes("| Malay / Bahasa Melayu |"));
  assert.ok(source.includes("DeepSeek V4.1 Flash 1214"));
  assert.ok(source.includes("| Chinese / Mandarin |"));
  assert.equal(source.includes("Google Gemini 3.1 Flash Lite"), false);
  assert.ok(source.includes("| English |"));
  assert.ok(source.includes("OpenAI GPT-6 Luna"));
  assert.ok(source.includes("OpenAI GPT-OSS 120B"));
  assert.equal(source.includes("NVIDIA Nemotron 3.5 Lightning"), false);
  assert.equal(source.includes("Qwen3.7 Flash"), false);
  assert.equal(source.includes("Amazon Nova Micro"), false);
  assert.ok(source.includes("Xiaomi MiMo V2.6 Pro"));
  assert.ok(source.includes("Meta Muse Ember 1.1"));
  assert.ok(source.includes("## Triggers"));
  assert.ok(source.includes("| Automatically |"));
  assert.ok(source.includes("| Manual |"));
  assert.ok(source.includes(":::tip"));
  assert.ok(source.includes("If you want to send an item reliably"));
  assert.equal(source.includes("## Choose model and style"), false);
  assert.equal(source.includes("## Control AI replies"), false);
  assert.equal(source.includes("## Publish"), false);
  assert.equal(source.includes("DocMediaPlaceholder"), false);
});

test("Send messages guide uses two setup steps", () => {
  const source = readGuide("automate/send-messages-and-assets.mdx");

  assert.ok(source.includes("## 1. Create the action"));
  assert.ok(source.includes("## 2. Describe the condition"));
  assert.ok(
    source.includes("Write a short Name that is easy to scan on the canvas"),
  );
  assert.ok(
    source.indexOf("## 1. Create the action") <
      source.indexOf("## 2. Describe the condition"),
  );
  assert.ok(
    source.includes(
      "![Create the send message action](https://storage.kilobot.app/docs/docs-send-msg.png)",
    ),
  );
  assert.equal(
    source
      .slice(source.indexOf("## 2. Describe the condition"))
      .includes("DocMediaPlaceholder"),
    false,
  );
  assert.equal(source.includes("send-message-steps.png"), false);
  assert.equal(source.includes('className="steps"'), false);
});

test("Human in the loop shows the escalated Inbox state", () => {
  const source = readGuide("automate/human-in-the-loop.mdx");

  assert.ok(source.includes("## 1. Add human escalation"));
  assert.ok(source.includes("## 2. Describe the condition"));
  assert.ok(
    source.indexOf("## 1. Add human escalation") <
      source.indexOf("## 2. Describe the condition"),
  );
  assert.equal(source.includes('className="steps"'), false);
  assert.equal(source.includes("## Close a completed conversation"), false);
  assert.ok(source.includes("What a teammate sees after escalation"));
  assert.ok(
    source.includes(
      "![What a teammate sees after escalation](https://storage.kilobot.app/docs/docs-human.png)",
    ),
  );
  assert.equal(source.includes("human-escalation-inbox.png"), false);
  assert.equal(source.includes("DocMediaPlaceholder"), false);
  assert.equal(source.includes("verify-human-handoff.mp4"), false);
});

test("Automate bookings uses two essential workflow steps", () => {
  const source = readGuide("automate/automate-bookings.mdx");

  assert.ok(source.includes("## 1. Add the booking action"));
  assert.ok(source.includes("## 2. Describe the booking condition"));
  assert.ok(source.includes("From the Workflows page"));
  assert.ok(source.includes("Book appointment"));
  assert.ok(
    source.includes(
      "![Configure the booking action](https://storage.kilobot.app/docs/docs-booking.png)",
    ),
  );
  assert.equal(source.includes("book-appointment-action.png"), false);
  assert.equal(
    source
      .slice(source.indexOf("## 2. Describe the booking condition"))
      .includes("DocMediaPlaceholder"),
    false,
  );
  assert.equal(source.includes('className="steps"'), false);
  assert.equal(source.includes("Workflows → Direct Message"), false);
  assert.equal(source.includes("Save the Workflow"), false);
  assert.equal(source.includes("verify-automated-booking.mp4"), false);
});

test("Reminders omits History monitoring and its video brief", () => {
  const source = readGuide("automate/reminders.mdx");

  assert.equal(source.includes("## Monitor History"), false);
  assert.equal(source.includes("Reminder History"), false);
  assert.equal(source.includes("Show appointment Reminders"), false);
  assert.equal(source.includes("reminders-verify.mp4"), false);
  assert.ok(source.includes("Activate reminders for eligible appointments"));
});

test("other channel setup paths stay direct", () => {
  for (const relativePath of [
    "channels/instagram.mdx",
    "channels/messenger.mdx",
    "channels/website-widget.mdx",
  ]) {
    const source = readGuide(relativePath);
    assert.ok(source.includes("Setup is straightforward:"));
    assert.ok((source.match(/<li>/g) ?? []).length <= 3);
    if (relativePath === "channels/website-widget.mdx") {
      assert.equal(source.includes("DocMediaPlaceholder"), false, relativePath);
      assert.equal(source.includes("assetPath"), false, relativePath);
      assert.ok(source.includes("Copy the code snippet."), relativePath);
      assert.ok(
        source.includes(
          "Paste the code snippet into your website HTML <code>&lt;script&gt;</code>",
        ),
        relativePath,
      );
    } else {
      assert.ok(source.includes(":::important"), relativePath);
      assert.ok(source.includes("Meta Business Suite"), relativePath);
      assert.equal(source.includes("DocMediaPlaceholder"), false, relativePath);
      assert.equal(source.includes("assetPath"), false, relativePath);
    }
  }
});

test("Quick Start uses the approved five-minute introduction", () => {
  assert.match(
    readGuide("start-here/quick-start.mdx"),
    /In about 5 minutes, you will create and test a working agent using Northstar Dental as the example\./,
  );
});
