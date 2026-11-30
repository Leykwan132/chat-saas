import { useState } from "react";
import { Bell } from "lucide-react";
import type { Id } from "../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PushNotificationsPanel } from "./PushNotificationsPanel";

export function NotificationButton({ agentId }: { agentId: Id<"agents"> }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11 md:size-9"
          aria-label="Notifications"
          title="Notifications"
        >
          <Bell className="size-4" aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Notifications</DialogTitle>
          <DialogDescription>
            Manage this agent’s alerts on your current device.
          </DialogDescription>
        </DialogHeader>
        {open && <PushNotificationsPanel key={agentId} agentId={agentId} />}
      </DialogContent>
    </Dialog>
  );
}
