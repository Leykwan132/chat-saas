import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { PartnerPermissionTable } from "./PartnerPermissionTable";
import { Permission } from "../../../shared/permissions";

test("shows the two role columns and assigned-chat restriction separately", () => {
  const markup = renderToStaticMarkup(
    <PartnerPermissionTable
      settings={{
        adminPermissions: [Permission.CHATS_READ],
        memberPermissions: [Permission.CHATS_READ],
        memberAssignedChatsOnly: true,
      }}
      disabled={false}
      onChange={() => {}}
    />,
  );
  expect(markup).toContain("Admin");
  expect(markup).toContain("Member");
  expect(markup).toContain("Only view assigned chats");
  expect(markup).toContain('aria-label="Member: Only view assigned chats"');
  expect(markup).toContain('aria-checked="true"');
  expect(markup).not.toContain("Full Control");
  expect(markup).not.toContain("Manage Roles &amp; Permissions");
});
