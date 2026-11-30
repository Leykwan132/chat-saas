import { MessageCircleQuestionMark } from "lucide-react";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { supportOptions } from "./supportOptions";

export function SupportSubmenu({ disabled = false }: { disabled?: boolean }) {
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger
        disabled={disabled}
        className="min-h-11 md:min-h-0"
      >
        <MessageCircleQuestionMark className="size-4" />
        Need help?
      </DropdownMenuSubTrigger>
      <DropdownMenuPortal>
        <DropdownMenuSubContent>
          <DropdownMenuGroup>
            {supportOptions.map((option) => (
              <DropdownMenuItem key={option.title} asChild>
                <a href={option.href} target={option.target} rel={option.rel}>
                  <option.icon className="size-4" />
                  {option.title}
                </a>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuSubContent>
      </DropdownMenuPortal>
    </DropdownMenuSub>
  );
}
