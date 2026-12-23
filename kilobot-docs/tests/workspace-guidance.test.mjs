import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

const docsDirectory = fileURLToPath(new URL("../docs/", import.meta.url));
function readGuide(relativePath) {
  return readFileSync(`${docsDirectory}${relativePath}`, "utf8");
}

test("Roles and permissions stays focused on three roles and owner control", () => {
  const source = readGuide("team/roles-and-permissions.mdx");

  assert.ok(source.includes("## Three roles"));
  assert.ok(source.includes("| **Owner** |"));
  assert.ok(source.includes("| **Admin** |"));
  assert.ok(source.includes("| **Member** |"));
  assert.ok(
    source.includes(
      "Only the **Owner** can set what each role can see and manage",
    ),
  );
  assert.ok(source.includes("## Give access"));
  assert.equal(source.includes('kind="image"'), false);
  assert.equal(source.includes("role-permissions.png"), false);
  assert.equal(source.includes("## Start with responsibility"), false);
  assert.equal(source.includes('kind="video"'), false);
  assert.equal(source.includes("Northstar receptionist"), false);
});

test("Availability omits slot troubleshooting", () => {
  const source = readGuide("bookings/availability.mdx");

  assert.ok(
    source.includes(
      "![Configure teammate Availability](https://storage.kilobot.app/docs/docs-availability.png)",
    ),
  );
  assert.equal(source.includes("## Understand slot evaluation"), false);
  assert.equal(
    source.includes("continuous valid interval that includes both"),
    false,
  );
  assert.equal(source.includes("## Troubleshoot a missing slot"), false);
  assert.equal(source.includes("Diagnose a missing booking slot"), false);
});

test("Services and Availability explain auto-booking prerequisites", () => {
  const services = readGuide("bookings/services.mdx");
  const availability = readGuide("bookings/availability.mdx");

  assert.ok(
    services.includes(
      '<span className="docs-required-tag">Required for auto booking</span>',
    ),
  );
  assert.ok(
    availability.includes(
      '<span className="docs-required-tag">Required for auto booking</span>',
    ),
  );
  assert.ok(services.includes("## Service settings"));
  assert.ok(services.includes("| **Booking fields** |"));
  assert.equal(
    services.includes("Open **Services** and choose **Add a service**"),
    false,
  );
  assert.equal(services.includes("DocMediaPlaceholder"), false);
  assert.equal(services.includes("assetPath"), false);
  assert.ok(services.includes(":::important"));
  assert.ok(services.includes("which Service to book"));
  assert.ok(availability.includes(":::important"));
  assert.ok(
    availability.includes(
      "eligible teammate with working hours and an open Calendar slot",
    ),
  );
});
