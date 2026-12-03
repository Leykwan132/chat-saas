import { makeFunctionReference } from "convex/server";
import type { PartnerOrganizationPermissions } from "../../../shared/partnerPermissions";
import type { Id } from "../../../convex/_generated/dataModel";

type OrganizationArgs = {
  partnerOrganizationId: Id<"whiteLabelPartnerOrganizations">;
};

export const partnerPermissionsApi = {
  get: makeFunctionReference<
    "query",
    OrganizationArgs,
    PartnerOrganizationPermissions
  >("whiteLabel/organizationPermissions:get"),
  update: makeFunctionReference<
    "mutation",
    OrganizationArgs & PartnerOrganizationPermissions,
    null
  >("whiteLabel/organizationPermissions:update"),
};
