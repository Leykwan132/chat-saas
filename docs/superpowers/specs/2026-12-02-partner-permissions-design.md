# Partner organization permissions

2026-12-02 [USER] Approved: partners configure Admin and Member permissions separately for each customer organization. Include a member-only assigned-chat restriction. Regular Kilobot organizations retain existing behavior.

## Design

Expose a permission matrix in Partner Programme Customers with organization selection and Admin/Member columns. Reuse existing permission names and team permission arrays. Partner owners may read and update only their own customer organizations. Preserve owner access. Validate permission slugs and role restrictions server-side.

Store an optional `memberAssignedChatsOnly` boolean on the customer organization row. Missing means the existing unrestricted behavior; enable it only by explicit partner choice. Resolve restriction by the active workspace organization and local membership, including native sign-in to that organization, never hostname alone.

Restricted members see only conversations whose human `assignedUserId` equals their WorkOS user ID. Unassigned conversations and other members' conversations are inaccessible. Apply to inbox lists, counts, searches, direct messages, conversation details and chat mutations/actions. Assignment changes take effect reactively. Retain their existing reply and other permissions. Admin and owner visibility stays unchanged.

## Approaches

Selected per-organization settings reuse existing role permissions and fit the approved scope. A shared partner policy was declined in favor of per-organization settings. A client-only inbox filter cannot enforce access, so use backend checks.

## Validation

Regression tests prove partner isolation, assigned/unassigned/other-user visibility, direct access rejection, role differences, switching the restriction off, and unchanged ordinary organization access. Scoped formatting, focused tests and type validation precede handoff. No production deployment or release changelog until availability is confirmed.
