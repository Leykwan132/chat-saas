import type { Id } from "../../../convex/_generated/dataModel";
import { useConversationAiExclusion } from "./useConversationAiExclusion";
import { Switch } from "@/components/ui/switch";

export function ConversationAiExclusion({
  conversationId,
  excluded,
  canEdit,
}: {
  conversationId: Id<"conversations">;
  excluded: boolean;
  canEdit: boolean;
}) {
  const { saving, update } = useConversationAiExclusion(conversationId);
  return (
    <label className="flex min-h-12 items-center justify-between gap-4 py-2 text-sm">
      <span className="min-w-0">
        <span className="block font-medium">Exclude from AI replies</span>
        <span className="block text-xs text-muted-foreground">
          Keep this chat human-only.
        </span>
      </span>
      <Switch
        aria-label="Exclude from AI replies"
        checked={excluded}
        disabled={!canEdit || saving}
        onCheckedChange={(checked) => void update(checked)}
      />
    </label>
  );
}
