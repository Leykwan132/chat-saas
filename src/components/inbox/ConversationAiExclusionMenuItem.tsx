import { Bot, BotOff } from "lucide-react";
import type { Id } from "../../../convex/_generated/dataModel";
import { Permission } from "../../../shared/permissions";
import { ContextMenuItem } from "@/components/ui/context-menu";
import { usePermissions } from "@/hooks/usePermissions";
import { useConversationAiExclusion } from "./useConversationAiExclusion";

export function ConversationAiExclusionMenuItem({
  conversationId,
  excluded,
}: {
  conversationId: Id<"conversations">;
  excluded: boolean | undefined;
}) {
  const { can } = usePermissions();
  const canEdit = can(Permission.CHATS_ASSIGN);
  const { saving, update } = useConversationAiExclusion(conversationId);
  return (
    <ContextMenuItem
      disabled={!canEdit || excluded === undefined || saving}
      onSelect={() => void update(!excluded)}
    >
      {excluded ? <Bot className="size-4" /> : <BotOff className="size-4" />}
      {excluded ? "Include in AI replies" : "Exclude from AI replies"}
    </ContextMenuItem>
  );
}
