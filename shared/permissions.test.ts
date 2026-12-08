import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { DEFAULT_ADMIN_FEATURE_ACCESS } from "./teamAccessCatalog";
import { getUpdatedPermissions } from "../src/components/teams/teamPermissionSettings";
import {
  mapFeatureAccessToPermissions,
  Permission,
  ROLE_PERMISSIONS,
  resolvePermissionsForRole,
} from "./permissions";

test("admin role receives agent-create by default", () => {
  expect(
    mapFeatureAccessToPermissions("admin", DEFAULT_ADMIN_FEATURE_ACCESS),
  ).toContain(Permission.AGENTS_CREATE);
  expect(
    resolvePermissionsForRole("admin", [Permission.AGENTS_MANAGE]),
  ).toContain(Permission.AGENTS_CREATE);
});

test("roles panel no longer reserves agent-create for owners only", () => {
  const source = readFileSync(
    join(
      dirname(fileURLToPath(import.meta.url)),
      "../src/components/teams/TeamRolesAndPermissionsPanel.tsx",
    ),
    "utf8",
  );
  expect(source).not.toContain(
    "p === Permission.AGENTS_CREATE && role !== 'owner'",
  );
});

test("takeover defaults to owners and admins, and can be explicitly granted to members", () => {
  expect(ROLE_PERMISSIONS.owner).toContain(Permission.CHATS_TAKEOVER);
  expect(ROLE_PERMISSIONS.admin).toContain(Permission.CHATS_TAKEOVER);
  expect(ROLE_PERMISSIONS.member).not.toContain(Permission.CHATS_TAKEOVER);
  expect(
    resolvePermissionsForRole("member", [Permission.CHATS_TAKEOVER]),
  ).toContain(Permission.CHATS_TAKEOVER);
});

test("the workspace role editor can enable and disable takeover independently", () => {
  const viewInbox = getUpdatedPermissions("chats", "view", []);
  const withTakeover = getUpdatedPermissions(
    "chats_takeover",
    "edit",
    viewInbox,
  );
  expect(withTakeover).toContain(Permission.CHATS_TAKEOVER);
  expect(withTakeover).not.toContain(Permission.CHATS_ASSIGN);
  const inboxEditor = getUpdatedPermissions("chats", "edit", withTakeover);
  const withoutTakeover = getUpdatedPermissions(
    "chats_takeover",
    "none",
    inboxEditor,
  );
  expect(withoutTakeover).toContain(Permission.CHATS_ASSIGN);
  expect(withoutTakeover).not.toContain(Permission.CHATS_TAKEOVER);
});
