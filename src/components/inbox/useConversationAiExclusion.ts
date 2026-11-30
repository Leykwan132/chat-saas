import { useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import type { Id } from "../../../convex/_generated/dataModel";
import { api } from "../../../convex/_generated/api";

export function useConversationAiExclusion(
  conversationId: Id<"conversations">,
) {
  const setExcluded = useMutation(api.conversationAiExclusion.setExcluded);
  const [saving, setSaving] = useState(false);
  async function update(checked: boolean) {
    setSaving(true);
    try {
      await setExcluded({ conversationId, excluded: checked });
      toast.success(
        checked
          ? "Chat excluded from AI replies"
          : "Chat can receive AI replies again",
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not update AI exclusion",
      );
    } finally {
      setSaving(false);
    }
  }
  return { saving, update };
}
