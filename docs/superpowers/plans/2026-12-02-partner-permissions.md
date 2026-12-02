# Partner permissions implementation plan

**Goal:** Partner-managed Admin/Member permission matrix with enforced assigned-chat-only member visibility.
**Architecture:** Existing team permission arrays; optional organization restriction; shared backend authorization helper.
**Spec:** docs/superpowers/specs/2026-12-02-partner-permissions-design.md

## Global constraints

Node 22 for all scripts. Code files <=300 lines after formatting. No new comments, fallbacks, production deploy, branch rename or release entry. Existing isolated Conductor workspace.

## Review focus

Cross-partner changes rejected; unassigned chats inaccessible; native access to partner org cannot bypass; search/counters cannot leak; existing ordinary organizations unchanged.

## Tasks

- [x] Partner configuration API and UI: write failing isolation/configuration tests, implement `whiteLabel/organizationPermissions` get/update with organization ID, admin/member arrays and `memberAssignedChatsOnly`; add Customers permission matrix; run tests.
- [x] Inbox authorization: write failing scope tests; implement `getConversationVisibility(ctx)` and `assertConversationVisible(ctx, conversation)`; apply to read/write entrypoints, list/search/count paths; test assignment changes and ordinary org behavior.
- [x] Verification: run focused tests, scoped formatting and check under Node22, type validation; review diff; record unreleased outcome in CONTINUITY.md.
