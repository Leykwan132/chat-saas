import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

const docsDirectory = fileURLToPath(new URL("../docs/", import.meta.url));
const outcomeHeading = "### By the end, you will";
const outcomeImport =
  "import DocOutcomes from '@site/src/components/DocOutcomes';";
const outcomeContainerPattern =
  /<DocOutcomes>\n\n### By the end, you will\n\n(?:- .+(?:\n|$)){3,5}\n<\/DocOutcomes>/;

import { guides } from "./guide-expectations.mjs";
const excludedGuides = [
  "start-here/welcome.mdx",
  "start-here/launch-guide.mdx",
  "releases/changelog.mdx",
];

function readGuide(relativePath) {
  return readFileSync(`${docsDirectory}${relativePath}`, "utf8");
}

function parseOutcomes(source) {
  const section = source.match(
    /### By the end, you will\n\n((?:- .+(?:\n|$)){3,5})/,
  );
  return section?.[1]
    .trim()
    .split("\n")
    .map((line) => line.slice(2));
}

function countWords(value) {
  return value.replace(/[`*_]/g, "").trim().split(/\s+/).length;
}

function assertGuideOutcomes(relativePath, expectedOutcomes) {
  const source = readGuide(relativePath);
  const headingMatches = source.match(/### By the end, you will/g) ?? [];
  const importMatches =
    source.match(
      /import DocOutcomes from '@site\/src\/components\/DocOutcomes';/g,
    ) ?? [];
  const openingMatches = source.match(/<DocOutcomes>/g) ?? [];
  const closingMatches = source.match(/<\/DocOutcomes>/g) ?? [];
  const outcomes = parseOutcomes(source);
  const headingIndex = source.indexOf(outcomeHeading);
  const verifiedIndex = source.indexOf("<DocVerified date=");
  const firstSectionIndex = source.indexOf("\n## ");

  assert.equal(headingMatches.length, 1, relativePath);
  assert.equal(importMatches.length, 1, `${relativePath}: import`);
  assert.equal(openingMatches.length, 1, `${relativePath}: opening`);
  assert.equal(closingMatches.length, 1, `${relativePath}: closing`);
  assert.match(source, outcomeContainerPattern, `${relativePath}: wrapper`);
  assert.deepEqual(outcomes, expectedOutcomes, relativePath);
  assert.ok(headingIndex > source.indexOf("\n# "), relativePath);
  if (verifiedIndex >= 0) {
    assert.ok(
      verifiedIndex < headingIndex,
      `${relativePath}: verification date`,
    );
  }
  assert.ok(firstSectionIndex > headingIndex, relativePath);
  assert.ok(outcomes.length >= 3 && outcomes.length <= 5, relativePath);

  for (const outcome of outcomes) {
    assert.match(outcome, /^[A-Z]/, `${relativePath}: ${outcome}`);
    assert.ok(countWords(outcome) <= 14, `${relativePath}: ${outcome}`);
  }
}

test("instructional guides preview their outcomes", () => {
  for (const [relativePath, expectedOutcomes] of guides) {
    assertGuideOutcomes(relativePath, expectedOutcomes);
  }
});

test("non-instructional pages do not show the outcome preview", () => {
  for (const relativePath of excludedGuides) {
    const source = readGuide(relativePath);
    assert.doesNotMatch(source, /### By the end, you will/);
    assert.ok(!source.includes(outcomeImport));
    assert.doesNotMatch(source, /<\/?DocOutcomes>/);
  }
});

test("instructional guides offer page-specific next steps", () => {
  for (const relativePath of guides.keys()) {
    const source = readGuide(relativePath);
    const nextSteps = source.split("## Next steps")[1];

    assert.ok(nextSteps, `${relativePath}: next steps`);
    assert.ok((nextSteps.match(/^- \[/gm) ?? []).length >= 2, relativePath);
  }
  for (const relativePath of [
    "automate/send-messages-and-assets.mdx",
    "automate/follow-ups.mdx",
    "engage/inbox.mdx",
  ]) {
    const source = readGuide(relativePath);
    assert.equal(source.includes("Add human handoff"), false, relativePath);
    assert.ok(source.includes("Human escalation"), relativePath);
  }
});

test("public guides do not show success panels", () => {
  for (const relativePath of [...guides.keys(), ...excludedGuides]) {
    assert.equal(
      readGuide(relativePath).includes("DocSuccess"),
      false,
      relativePath,
    );
  }
});

test("public guides do not retain media placeholders", () => {
  for (const relativePath of guides.keys()) {
    const source = readGuide(relativePath);
    assert.equal(source.includes("DocMediaPlaceholder"), false, relativePath);
    assert.equal(source.includes("assetPath"), false, relativePath);
  }
});

test("guides show outcomes without standalone testing sections", () => {
  for (const relativePath of guides.keys()) {
    if (relativePath === "start-here/quick-start.mdx") continue;

    assert.doesNotMatch(
      readGuide(relativePath),
      /^## (?:Test|Verify)|^## Assign and test/m,
      relativePath,
    );
  }
});
