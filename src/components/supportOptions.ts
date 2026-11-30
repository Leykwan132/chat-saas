import { BookOpenText, Bug, Mail } from "lucide-react";
import { SiWhatsapp } from "react-icons/si";
import { KILOBOT_DOCS_URL } from "@/lib/docsLinks";

export const supportOptions = [
  {
    title: "Help center",
    description: "Find setup guides and answers for every KiloBot feature.",
    action: "Browse docs",
    href: KILOBOT_DOCS_URL,
    icon: BookOpenText,
    target: undefined,
    rel: undefined,
  },
  {
    title: "Report a bug",
    description: "Tell us what went wrong so we can investigate.",
    action: "Open form",
    href: "https://forms.gle/Hoo56T7Qj3yEBEeZ9",
    icon: Bug,
    target: "_blank",
    rel: "noreferrer",
  },
  {
    title: "WhatsApp support",
    description: "Chat directly with the Kilobot support team.",
    action: "Start chat",
    href: "https://wa.me/60129499394",
    icon: SiWhatsapp,
    target: "_blank",
    rel: "noreferrer",
  },
  {
    title: "Email support",
    description: "Send a detailed question to our support inbox.",
    action: "Write email",
    href: "mailto:support@kilobot.app",
    icon: Mail,
    target: undefined,
    rel: undefined,
  },
] as const;
