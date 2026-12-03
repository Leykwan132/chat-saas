import { v } from "convex/values";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import {
  assertCurrentPartnerAccess,
  assertPartnerOrganizationAccess,
} from "./access";
import {
  ROLE_PERMISSIONS,
  resolvePermissionsForRole,
  type PermissionSlug,
} from "../../shared/permissions";
import { validatePartnerPermissions } from "../../shared/partnerPermissions";

const settingsValidator = v.object({
  adminPermissions: v.array(v.string()),
  memberPermissions: v.array(v.string()),
  memberAssignedChatsOnly: v.boolean(),
});

async function getManagedOrganization(
  ctx: QueryCtx | MutationCtx,
  id: Id<"whiteLabelPartnerOrganizations">,
) {
  const { partner } = await assertCurrentPartnerAccess(ctx);
  const organization = await assertPartnerOrganizationAccess(
    ctx,
    partner._id,
    id,
  );
  const team = await ctx.db.get(organization.teamId);
  if (team === null || team.type !== "organizational") {
    throw new Error("Customer organization workspace not found.");
  }
  return { organization, team };
}

export const get = query({
  args: { partnerOrganizationId: v.id("whiteLabelPartnerOrganizations") },
  returns: settingsValidator,
  handler: async (ctx, args) => {
    const { organization, team } = await getManagedOrganization(
      ctx,
      args.partnerOrganizationId,
    );
    return {
      adminPermissions: resolvePermissionsForRole(
        "admin",
        (team.adminPermissions ?? ROLE_PERMISSIONS.admin) as PermissionSlug[],
      ),
      memberPermissions: resolvePermissionsForRole(
        "member",
        (team.memberPermissions ?? ROLE_PERMISSIONS.member) as PermissionSlug[],
      ),
      memberAssignedChatsOnly: organization.memberAssignedChatsOnly === true,
    };
  },
});

export const update = mutation({
  args: {
    partnerOrganizationId: v.id("whiteLabelPartnerOrganizations"),
    ...settingsValidator.fields,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { organization, team } = await getManagedOrganization(
      ctx,
      args.partnerOrganizationId,
    );
    const adminPermissions = validatePartnerPermissions(
      "admin",
      args.adminPermissions,
    );
    const memberPermissions = validatePartnerPermissions(
      "member",
      args.memberPermissions,
    );
    const updatedAt = Date.now();
    await ctx.db.patch(team._id, {
      adminPermissions,
      memberPermissions,
      updatedAt,
    });
    await ctx.db.patch(organization._id, {
      memberAssignedChatsOnly: args.memberAssignedChatsOnly,
      updatedAt,
    });
    if (args.memberAssignedChatsOnly && !organization.memberAssignedChatsOnly) {
      await ctx.scheduler.runAfter(0, internal.inboxEscalationCounts.backfill, {
        cursor: null,
      });
    }
    if (team.workosOrgId) {
      for (const roleKey of ["admin", "member"] as const) {
        await ctx.scheduler.runAfter(
          0,
          internal.orgRoles.syncOrganizationRolePermissionsAction,
          {
            workosOrgId: team.workosOrgId,
            roleKey,
            previousPermissions: team[`${roleKey}Permissions`] ?? [
              ...ROLE_PERMISSIONS[roleKey],
            ],
            newPermissions:
              roleKey === "admin" ? adminPermissions : memberPermissions,
          },
        );
      }
    }
    return null;
  },
});
