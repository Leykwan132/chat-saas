import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { PartnerPanel } from "./PartnerPanel";
import { PartnerPermissionTable } from "./PartnerPermissionTable";
import { partnerPermissionsApi } from "./partnerPermissionsApi";
import type { PartnerOverview } from "@/lib/whiteLabelApi";
import type { Id } from "../../../convex/_generated/dataModel";
import type { PartnerOrganizationPermissions } from "../../../shared/partnerPermissions";

type Organization = PartnerOverview["organizations"][number];

function OrganizationEditor({ organization }: { organization: Organization }) {
  const partnerOrganizationId =
    organization.partnerOrganizationId as Id<"whiteLabelPartnerOrganizations">;
  const saved = useQuery(partnerPermissionsApi.get, { partnerOrganizationId });
  const update = useMutation(partnerPermissionsApi.update);
  const [draft, setDraft] = useState<PartnerOrganizationPermissions | null>(
    null,
  );
  const [isSaving, setIsSaving] = useState(false);
  const settings = draft ?? saved;

  const save = async () => {
    if (!settings) return;
    setIsSaving(true);
    try {
      await update({ partnerOrganizationId, ...settings });
      setDraft(null);
      toast.success("Organization permissions updated.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to update permissions.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (!settings) return <Spinner aria-label="Loading permissions" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="max-h-[32rem] overflow-auto rounded-md border">
        <PartnerPermissionTable
          settings={settings}
          disabled={isSaving}
          onChange={setDraft}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Changes apply to this organization only. Owner access stays unchanged.
        Required permissions are included by the role.
      </p>
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          disabled={!draft || isSaving}
          onClick={() => setDraft(null)}
        >
          Discard changes
        </Button>
        <Button disabled={!draft || isSaving} onClick={() => void save()}>
          {isSaving && <Spinner />}Save permissions
        </Button>
      </div>
    </div>
  );
}

export function PartnerOrganizationPermissions({
  organizations,
}: {
  organizations: Organization[];
}) {
  const [selectedId, setSelectedId] = useState("");
  const selected =
    organizations.find(
      (organization) => organization.partnerOrganizationId === selectedId,
    ) ?? organizations[0];
  if (!selected) return null;

  return (
    <PartnerPanel className="mt-8">
      <CardHeader>
        <CardTitle>Roles &amp; permissions</CardTitle>
        <CardDescription>
          Choose what admins and members can access in each customer
          organization.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Select
          value={selected.partnerOrganizationId}
          onValueChange={setSelectedId}
        >
          <SelectTrigger
            aria-label="Permissions organization"
            className="w-full sm:w-72"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {organizations.map((organization) => (
                <SelectItem
                  key={organization.partnerOrganizationId}
                  value={organization.partnerOrganizationId}
                >
                  {organization.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <OrganizationEditor
          key={selected.partnerOrganizationId}
          organization={selected}
        />
      </CardContent>
    </PartnerPanel>
  );
}
