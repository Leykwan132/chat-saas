import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import type { Id } from "../../../convex/_generated/dataModel";
import { ConversationAiExclusionMenuItem } from "./ConversationAiExclusionMenuItem";

const state = vi.hoisted(() => ({
  canEdit: true,
  saving: false,
  update: vi.fn(),
  onSelect: () => {},
}));
vi.mock("@/hooks/usePermissions", () => ({
  usePermissions: () => ({ can: () => state.canEdit }),
}));
vi.mock("./useConversationAiExclusion", () => ({
  useConversationAiExclusion: () => state,
}));
vi.mock("@/components/ui/context-menu", () => ({
  ContextMenuItem: ({
    onSelect,
    ...props
  }: {
    onSelect: () => void;
    disabled: boolean;
    children: React.ReactNode;
  }) => {
    state.onSelect = onSelect;
    return <button {...props} />;
  },
}));
beforeEach(() => {
  state.canEdit = true;
  state.saving = false;
  state.update.mockReset();
});
function render(excluded: boolean | undefined) {
  return renderToStaticMarkup(
    <ConversationAiExclusionMenuItem
      conversationId={"chat" as Id<"conversations">}
      excluded={excluded}
    />,
  );
}
test("offers the opposite action for the current exclusion state", () => {
  expect(render(false)).toContain("Exclude from AI replies");
  state.onSelect();
  expect(state.update).toHaveBeenLastCalledWith(true);
  expect(render(true)).toContain("Include in AI replies");
  state.onSelect();
  expect(state.update).toHaveBeenLastCalledWith(false);
});
test("disables the action without permission, known state, or while saving", () => {
  expect(render(undefined)).toContain('disabled=""');
  state.canEdit = false;
  expect(render(false)).toContain('disabled=""');
  state.canEdit = true;
  state.saving = true;
  expect(render(true)).toContain('disabled=""');
});
