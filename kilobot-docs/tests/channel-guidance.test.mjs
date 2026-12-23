import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

const docsDirectory = fileURLToPath(new URL("../docs/", import.meta.url));
function readGuide(relativePath) {
  return readFileSync(`${docsDirectory}${relativePath}`, "utf8");
}

test("WhatsApp explains coexistence before connection and safe disconnection", () => {
  const source = readGuide("channels/whatsapp.mdx");

  assert.ok(source.includes("## Connect with Coexistence"));
  assert.ok(source.includes('<div className="docs-image-compact">'));
  assert.ok(
    source.includes(
      "![Select WhatsApp Business App](https://storage.kilobot.app/docs/docs-coexistence.png)",
    ),
  );
  assert.ok(
    source.includes(
      "![WhatsApp connection request](https://storage.kilobot.app/docs/docs-connect-new.jpeg)",
    ),
  );
  assert.ok(
    source.indexOf(
      "Coexistence lets you use the same WhatsApp Business number",
    ) < source.indexOf('<ol className="steps">'),
  );
  assert.ok(
    source.includes(
      "Choose <strong>WhatsApp Business app</strong> for your business portfolio, then enter your phone number",
    ),
  );
  assert.ok(source.includes("WhatsApp sends a message asking you to connect"));
  assert.ok(
    source.includes(
      "![Scan the QR code to connect WhatsApp](https://storage.kilobot.app/docs/docs-scan-qr.png)",
    ),
  );
  assert.ok(
    source.includes(
      "![Add payment for the next connection step](https://storage.kilobot.app/docs/docs-payment.png)",
    ),
  );
  assert.ok(source.includes("## Add payment"));
  assert.ok(source.indexOf("## Add payment") < source.indexOf("## Disconnect"));
  assert.ok(
    source.includes(
      "This payment method is required for Broadcast, Follow-ups, and Reminders",
    ),
  );
  assert.ok(source.includes('<ol className="steps steps-start-3" start={3}>'));
  assert.ok(source.includes('<ol className="steps steps-start-4" start={4}>'));
  assert.equal(source.includes('<ol className="steps" start={5}>'), false);
  assert.equal(source.includes("Grant the requested messaging access"), false);
  assert.equal(
    source.includes("When Meta offers <strong>coexistence</strong>"),
    false,
  );
  assert.equal(source.includes("connect-msg.png"), false);
  assert.equal(
    (source.match(/className="docs-image-compact"/g) ?? []).length,
    4,
  );
  assert.equal(
    source.includes(
      "Complete Meta sign-in without closing the authorization window early",
    ),
    false,
  );
  assert.equal(
    source.includes("Select the intended business and WhatsApp account"),
    false,
  );
  assert.ok(
    source.includes(
      "Scan the QR code from the WhatsApp Business app on your phone",
    ),
  );
  assert.ok(
    source.indexOf(
      "Scan the QR code from the WhatsApp Business app on your phone",
    ) < source.indexOf("![Scan the QR code to connect WhatsApp]"),
  );
  assert.ok(
    source.includes(
      "Approve the prompt in the Meta login window. KiloBot then starts syncing your conversations.",
    ),
  );
  assert.equal(source.includes("connect-whatsapp.mp4"), false);
  assert.equal(source.includes('kind="video"'), false);
  assert.ok(
    source.includes(
      "Add a payment method if Meta asks for one before continuing the connection",
    ),
  );
  assert.equal(
    source.includes(
      "Complete the remaining prompts, then return to KiloBot to continue the initial history sync.",
    ),
    false,
  );
  assert.ok(source.includes("## Disconnect"));
  assert.ok(source.includes("clears its authorization"));
  assert.ok(
    source.includes("It does not delete the WhatsApp Business account"),
  );
  assert.ok(
    source.includes('className="docs-inline-video docs-inline-video-compact"'),
  );
  assert.equal(
    source.includes("Open <strong>Channels</strong> and select WhatsApp"),
    false,
  );
  assert.equal(source.includes("Choose <strong>Disconnect</strong>"), false);
  assert.equal(source.includes("If the number uses coexistence"), false);
  assert.ok(
    source.includes(
      'src="https://storage.kilobot.app/docs/sample-vid-demo.mp4"',
    ),
  );
});

test("Meta channel guides explain the conversation window", () => {
  for (const relativePath of [
    "channels/whatsapp.mdx",
    "channels/instagram.mdx",
    "channels/messenger.mdx",
  ]) {
    const source = readGuide(relativePath);
    const windowIndex = source.indexOf("## Conversation window");

    assert.ok(windowIndex >= 0, relativePath);
    assert.ok(windowIndex > source.indexOf("</DocOutcomes>"), relativePath);
    assert.match(source.slice(windowIndex), /conversation window/i);
    assert.ok(source.includes("- **When it opens:**"), relativePath);
    assert.ok(source.includes("- **While it is open:**"), relativePath);
    assert.ok(source.includes("- **After it closes:**"), relativePath);
  }
});

test("reminders and follow-ups keep pricing guidance concise", () => {
  for (const relativePath of [
    "automate/reminders.mdx",
    "automate/follow-ups.mdx",
  ]) {
    const source = readGuide(relativePath);

    assert.equal(
      source.includes("## Smart follow-up and reminder"),
      false,
      relativePath,
    );
    assert.equal(
      source.includes("Conversation window | Message path | Pricing impact"),
      false,
      relativePath,
    );
    assert.equal(
      source.includes("Avoids an unnecessary template charge"),
      false,
      relativePath,
    );
  }

  assert.ok(
    readGuide("automate/reminders.mdx").includes("/automate/follow-ups"),
  );
});

test("Broadcast explains the smart window alternative and pricing", () => {
  const source = readGuide("engage/broadcast.mdx");

  assert.ok(source.includes("## Smart sending and pricing"));
  assert.ok(
    source.includes(
      "Broadcasts are for audience-level, business-initiated messages",
    ),
  );
  assert.ok(
    source.includes(
      "Send a normal one-to-one message or workflow instead of a Broadcast",
    ),
  );
  assert.ok(source.includes("Avoids an unnecessary template charge"));
  assert.ok(
    source.includes(
      "Send the approved WhatsApp Message Template through Broadcast",
    ),
  );
  assert.ok(source.includes("Meta's current template pricing applies"));
  assert.ok(source.includes("official WhatsApp pricing"));
  assert.equal(source.includes("## Review history"), false);
  assert.equal(source.includes("broadcast-complete.mp4"), false);
  assert.ok(source.includes("Meta bills these message charges directly"));
  assert.ok(
    source.includes("valid payment method in your Meta Business account"),
  );
  assert.ok(
    source.includes(
      "KiloBot is not where you add that card or top up Meta message credit",
    ),
  );
});

test("Broadcast, Reminders, and Follow-ups explain Meta billing setup", () => {
  for (const [relativePath, featureName] of [
    ["engage/broadcast.mdx", "Broadcast"],
    ["automate/reminders.mdx", "Reminders"],
    ["automate/follow-ups.mdx", "Follow-ups"],
  ]) {
    const source = readGuide(relativePath);

    assert.ok(source.includes(":::important"), relativePath);
    assert.ok(
      source.includes(`before activating ${featureName}`),
      relativePath,
    );
    assert.ok(
      source.includes("Meta bills these message charges directly"),
      relativePath,
    );
    assert.ok(
      source.includes(
        "KiloBot is not where you add that card or top up Meta message credit",
      ),
      relativePath,
    );
    assert.ok(source.includes("## Pricing"), relativePath);
    assert.ok(source.includes("official WhatsApp pricing"), relativePath);
    assert.ok(
      source.includes(
        '<span className="docs-required-tag">Payment method required</span>',
      ),
      relativePath,
    );
    assert.ok(
      source.includes("[Add payment](/channels/whatsapp#add-payment)"),
      relativePath,
    );
    if (relativePath !== "automate/reminders.mdx") {
      assert.ok(
        source.includes(
          "![Add a payment method in Meta](https://storage.kilobot.app/docs/docs-payment.png)",
        ),
        relativePath,
      );
    }
  }
});
