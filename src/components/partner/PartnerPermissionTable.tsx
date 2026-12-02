import { Fragment } from "react";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  PERMISSION_CATEGORIES,
  PERMISSION_DESCRIPTIONS,
  PERMISSION_NAMES,
  resolvePermissionsForRole,
  type PermissionSlug,
} from "../../../shared/permissions";
import {
  PARTNER_MANAGED_PERMISSIONS,
  canGrantPartnerPermission,
  isRequiredPartnerPermission,
  type PartnerManagedRole,
  type PartnerOrganizationPermissions,
} from "../../../shared/partnerPermissions";

type Props = {
  settings: PartnerOrganizationPermissions;
  disabled: boolean;
  onChange: (settings: PartnerOrganizationPermissions) => void;
};

export function PartnerPermissionTable({
  settings,
  disabled,
  onChange,
}: Props) {
  const changePermission = (
    role: PartnerManagedRole,
    permission: PermissionSlug,
    enabled: boolean,
  ) => {
    const key = role === "admin" ? "adminPermissions" : "memberPermissions";
    const current = settings[key];
    onChange({
      ...settings,
      [key]: resolvePermissionsForRole(
        role,
        enabled
          ? [...current, permission]
          : current.filter((slug) => slug !== permission),
      ),
    });
  };
  const categories = [
    ...new Set(
      PARTNER_MANAGED_PERMISSIONS.map(
        (permission) => PERMISSION_CATEGORIES[permission],
      ),
    ),
  ];

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Permission</TableHead>
          <TableHead className="text-center">Admin</TableHead>
          <TableHead className="text-center">Member</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>
            <p className="font-medium">Only view assigned chats</p>
            <p className="text-xs text-muted-foreground">
              Hide unassigned chats and chats assigned to someone else.
            </p>
          </TableCell>
          <TableCell className="text-center text-xs text-muted-foreground">
            All chats
          </TableCell>
          <TableCell className="text-center">
            <Switch
              aria-label="Member: Only view assigned chats"
              checked={settings.memberAssignedChatsOnly}
              disabled={disabled}
              onCheckedChange={(checked) =>
                onChange({ ...settings, memberAssignedChatsOnly: checked })
              }
            />
          </TableCell>
        </TableRow>
        {categories.map((category) => (
          <Fragment key={category}>
            <TableRow>
              <TableCell
                colSpan={3}
                className="bg-muted/30 text-xs font-medium"
              >
                {category}
              </TableCell>
            </TableRow>
            {PARTNER_MANAGED_PERMISSIONS.filter(
              (permission) => PERMISSION_CATEGORIES[permission] === category,
            ).map((permission) => (
              <TableRow key={permission}>
                <TableCell>
                  <p className="font-medium">{PERMISSION_NAMES[permission]}</p>
                  <p className="text-xs text-muted-foreground">
                    {PERMISSION_DESCRIPTIONS[permission]}
                  </p>
                </TableCell>
                {(["admin", "member"] as const).map((role) => {
                  const current =
                    role === "admin"
                      ? settings.adminPermissions
                      : settings.memberPermissions;
                  const required = isRequiredPartnerPermission(
                    role,
                    permission,
                    current,
                  );
                  return (
                    <TableCell key={role} className="text-center">
                      {canGrantPartnerPermission(role, permission) ? (
                        <div className="flex flex-col items-center gap-1">
                          <Switch
                            aria-label={`${role === "admin" ? "Admin" : "Member"}: ${PERMISSION_NAMES[permission]}`}
                            checked={current.includes(permission)}
                            disabled={disabled || required}
                            onCheckedChange={(checked) =>
                              changePermission(role, permission, checked)
                            }
                          />
                          {required && (
                            <span className="text-xs text-muted-foreground">
                              Required
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Unavailable
                        </span>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </Fragment>
        ))}
      </TableBody>
    </Table>
  );
}
