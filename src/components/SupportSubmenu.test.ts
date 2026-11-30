import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

function readSource(relativePath: string) {
  const sourceUrl = new URL(relativePath, import.meta.url);
  return existsSync(sourceUrl) ? readFileSync(sourceUrl, "utf8") : "";
}

const optionsSource = readSource("./supportOptions.ts");
const dashboardSource = readSource("../layouts/DashboardLayout.tsx");
const workspaceSource = readSource("../pages/WorkspacePage.tsx");

test("offers the help center and exact direct support destinations", () => {
  expect(optionsSource).toContain("KILOBOT_DOCS_URL");
  expect(optionsSource).toContain("https://forms.gle/Hoo56T7Qj3yEBEeZ9");
  expect(optionsSource).toContain("https://wa.me/60129499394");
  expect(optionsSource).toContain("mailto:support@kilobot.app");
  expect(optionsSource.match(/target: ['"]_blank['"]/g)).toHaveLength(2);
  expect(optionsSource.match(/rel: ['"]noreferrer['"]/g)).toHaveLength(2);
});

test("places help above Settings in account menus instead of headers", () => {
  const accountSource = readSource("./UserProfileButton.tsx");
  const focusSource = readSource("../layouts/InboxFocusLayout.tsx");
  for (const source of [accountSource, focusSource]) {
    expect(source).toContain("<SupportSubmenu");
    expect(source.indexOf("<SupportSubmenu")).toBeLessThan(
      source.indexOf("<Settings className="),
    );
  }
  for (const source of [dashboardSource, workspaceSource]) {
    expect(source).not.toContain("SupportHoverCard");
  }
});
