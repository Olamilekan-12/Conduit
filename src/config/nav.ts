import {
  BookIcon,
  GaugeIcon,
  KeyIcon,
  LogsIcon,
  PulseIcon,
  TerminalIcon,
  WebhookIcon,
  type IconProps,
} from "@/components/icons";
import type { ComponentType } from "react";

export type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<IconProps>;
  /** Extra words the command palette matches against. */
  keywords: string[];
};

export const navItems: NavItem[] = [
  { href: "/overview", label: "Overview", icon: GaugeIcon, keywords: ["home", "dashboard", "summary"] },
  { href: "/keys", label: "API keys", icon: KeyIcon, keywords: ["secret", "token", "rotate", "revoke"] },
  { href: "/usage", label: "Usage", icon: PulseIcon, keywords: ["quota", "limits", "traffic", "chart"] },
  { href: "/logs", label: "Request logs", icon: LogsIcon, keywords: ["requests", "errors", "history", "search"] },
  { href: "/webhooks", label: "Webhooks", icon: WebhookIcon, keywords: ["events", "delivery", "replay", "endpoint"] },
  { href: "/tester", label: "API tester", icon: TerminalIcon, keywords: ["request", "send", "curl", "postman"] },
  { href: "/docs", label: "Docs", icon: BookIcon, keywords: ["reference", "guide", "help"] },
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}
