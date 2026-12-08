import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Settings2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import {
  ORG_ROLE_DEFINITIONS,
  type OrgRoleKey,
} from "../../../shared/teamRoleCatalog";
import { Permission } from "../../../shared/permissions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { TeamSectionHeader } from "@/components/teams/TeamSectionHeader";
import { usePermissions } from "@/hooks/usePermissions";

import { PermissionsListEditor } from "./TeamPermissionsListEditor";
import {
  getUpdatedPermissions,
  type UiPermissionKey,
} from "./teamPermissionSettings";

type TeamRolesAndPermissionsPanelProps = {
  teamId: Id<"teams">;
  canManage?: boolean;
  canManageAllRoles?: boolean;
  disabledReason?: string | null;
  className?: string;
};

function RoleRow({
  title,
  description,
  canManage,
  onManage,
}: {
  title: string;
  description: string;
  canManage: boolean;
  onManage: () => void;
}) {
  return (
    <li className="flex items-center justify-between gap-4 px-4 py-4">
      <div className="min-w-0">
        <div className="font-medium text-foreground">{title}</div>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <Button
        type="button"
        size="sm"
        className="shrink-0 gap-1.5"
        onClick={onManage}
      >
        <Settings2 className="size-3.5" />
        {canManage ? "Manage" : "View"}
      </Button>
    </li>
  );
}

function savedPermissionsForRole(
  role: OrgRoleKey,
  roleAccess: {
    ownerPermissions: string[];
    adminPermissions: string[];
    memberPermissions: string[];
  },
) {
  if (role === "owner") return roleAccess.ownerPermissions;
  if (role === "admin") return roleAccess.adminPermissions;
  return roleAccess.memberPermissions;
}

export function TeamRolesAndPermissionsPanel({
  teamId,
  canManage = false,
  canManageAllRoles = false,
  disabledReason,
  className,
}: TeamRolesAndPermissionsPanelProps) {
  const { can } = usePermissions();
  const roleAccess = useQuery(api.teamAccess.getRoleAccessForTeam, { teamId });
  const updateRoleAccess = useMutation(api.teamAccess.updateRoleAccessForTeam);

  const [managedRole, setManagedRole] = useState<OrgRoleKey | null>(null);
  const [draftPermissions, setDraftPermissions] = useState<string[] | null>(
    null,
  );
  const [saving, setSaving] = useState(false);

  const canEditPermissions = can(Permission.FULL_CONTROL);

  const canEditManagedRole =
    managedRole !== null &&
    canManage &&
    canEditPermissions &&
    (canManageAllRoles || managedRole === "member");

  useEffect(() => {
    if (managedRole === null || !roleAccess) return;
    setDraftPermissions(savedPermissionsForRole(managedRole, roleAccess));
  }, [managedRole, roleAccess]);

  const savedAccess =
    managedRole && roleAccess
      ? savedPermissionsForRole(managedRole, roleAccess)
      : null;

  const isDirty = useMemo(() => {
    if (!canEditManagedRole || !savedAccess || !draftPermissions) return false;
    if (savedAccess.length !== draftPermissions.length) return true;
    const savedSet = new Set(savedAccess);
    return draftPermissions.some((p) => !savedSet.has(p));
  }, [canEditManagedRole, draftPermissions, savedAccess]);

  const handleManageDialogOpenChange = (open: boolean) => {
    if (!open) {
      setManagedRole(null);
      setDraftPermissions(null);
    }
  };

  const handlePermissionChange = (
    key: UiPermissionKey,
    value: "edit" | "view" | "none",
  ) => {
    if (!canEditManagedRole || !draftPermissions || !managedRole) return;
    const updated = getUpdatedPermissions(key, value, draftPermissions);
    setDraftPermissions(updated);
  };

  const handleSave = async () => {
    if (
      !canEditManagedRole ||
      saving ||
      !isDirty ||
      !managedRole ||
      !draftPermissions
    )
      return;

    setSaving(true);
    try {
      await updateRoleAccess({
        teamId,
        role: managedRole,
        permissions: draftPermissions,
      });
      toast.success(
        `${managedRole.charAt(0).toUpperCase()}${managedRole.slice(1)} permissions updated`,
      );
      setManagedRole(null);
      setDraftPermissions(null);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not update role permissions",
      );
    } finally {
      setSaving(false);
    }
  };

  const loading = roleAccess === undefined;
  const managedRoleDefinition = ORG_ROLE_DEFINITIONS.find(
    (role) => role.key === managedRole,
  );

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <TeamSectionHeader title="Roles & permissions" />

      {disabledReason ? (
        <p className="text-sm text-muted-foreground">{disabledReason}</p>
      ) : !canEditPermissions ? (
        <p className="text-sm text-muted-foreground">
          Only team owners can manage roles and permissions. Teammates can view
          their access details below.
        </p>
      ) : canManage && !canManageAllRoles ? (
        <p className="text-sm text-muted-foreground">
          Only team owners can change owner and admin access. You can still
          manage member access.
        </p>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-card px-4 py-10">
          <Spinner className="size-5 text-muted-foreground" />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <ul className="divide-y divide-border">
            {ORG_ROLE_DEFINITIONS.map((role) => (
              <RoleRow
                key={role.key}
                title={role.name}
                description={role.description}
                canManage={canEditPermissions}
                onManage={() => setManagedRole(role.key)}
              />
            ))}
          </ul>
        </div>
      )}

      <Dialog
        open={managedRole !== null}
        onOpenChange={handleManageDialogOpenChange}
      >
        <DialogContent className="sm:max-w-lg p-8 gap-6">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold tracking-tight text-foreground">
              {canEditManagedRole ? "Manage" : "View"}{" "}
              {managedRoleDefinition?.name} Permissions
            </DialogTitle>
          </DialogHeader>

          <div className="no-scrollbar max-h-[min(65vh,36rem)] overflow-y-auto pr-1">
            {draftPermissions ? (
              <PermissionsListEditor
                draftPermissions={draftPermissions}
                readOnly={!canEditManagedRole}
                onChange={handlePermissionChange}
              />
            ) : null}
          </div>

          <DialogFooter className="mt-2 flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2">
            {!canEditManagedRole ? (
              <Button
                type="button"
                variant="outline"
                className="rounded-full px-6 w-fit self-end sm:self-auto"
                onClick={() => handleManageDialogOpenChange(false)}
              >
                Close
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full px-6 w-fit self-end sm:self-auto"
                  disabled={saving}
                  onClick={() => handleManageDialogOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  className="rounded-full px-6 w-fit self-end sm:self-auto"
                  disabled={!isDirty || saving}
                  onClick={() => void handleSave()}
                >
                  {saving ? <Spinner className="size-4" /> : "Save changes"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
