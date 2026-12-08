import { useMemo } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PermissionCategory } from "../../../shared/permissions";
import {
  CONSOLIDATED_ITEMS,
  getAccessValue,
  type UiPermissionItem,
  type UiPermissionKey,
} from "./teamPermissionSettings";

export function PermissionsListEditor({
  draftPermissions,
  readOnly = false,
  onChange,
}: {
  draftPermissions: string[];
  readOnly?: boolean;
  onChange: (key: UiPermissionKey, value: "edit" | "view" | "none") => void;
}) {
  const groupedItems = useMemo(() => {
    const groups: Record<PermissionCategory, UiPermissionItem[]> = {
      "Inbox & Customers": [],
      "AI Agent": [],
      "Team & Billing": [],
      People: [],
      "WorkOS Widgets": [],
    };
    CONSOLIDATED_ITEMS.forEach((item) => {
      groups[item.category].push(item);
    });
    return groups;
  }, []);

  return (
    <div className="flex flex-col gap-8 py-2">
      {(Object.keys(groupedItems) as PermissionCategory[]).map((category) => {
        const itemsInCategory = groupedItems[category];
        if (itemsInCategory.length === 0) return null;
        return (
          <div key={category} className="flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-foreground px-1 mb-1.5">
              {category}
            </h3>
            <ul className="flex flex-col gap-4">
              {itemsInCategory.map((item) => {
                const value = getAccessValue(item.key, draftPermissions);
                return (
                  <li
                    key={item.key}
                    className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-foreground leading-none">
                        {item.label}
                      </div>
                      <div className="mt-1.5 text-xs text-muted-foreground leading-normal">
                        {item.description}
                      </div>
                    </div>
                    <div className="ml-auto shrink-0">
                      <Select
                        value={value}
                        onValueChange={(val) =>
                          onChange(item.key, val as "edit" | "view" | "none")
                        }
                        disabled={readOnly}
                      >
                        <SelectTrigger
                          size="sm"
                          className="w-fit min-w-[80px] gap-1.5 px-3 text-xs font-semibold"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent align="end">
                          {item.type === "edit-view" && (
                            <>
                              <SelectItem value="edit">Edit</SelectItem>
                              <SelectItem value="view">View</SelectItem>
                              <SelectItem value="none">No access</SelectItem>
                            </>
                          )}
                          {item.type === "view" && (
                            <>
                              <SelectItem value="view">View</SelectItem>
                              <SelectItem value="none">No access</SelectItem>
                            </>
                          )}
                          {item.type === "edit" && (
                            <>
                              <SelectItem value="edit">Edit</SelectItem>
                              <SelectItem value="none">No access</SelectItem>
                            </>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
