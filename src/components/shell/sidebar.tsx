"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { signOut } from "@/app/(auth)/actions";
import { Badge } from "@/components/ui/badge";
import { isActive, navItems } from "@/config/nav";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui";
import { WorkspaceSwitcher } from "@/components/workspace/workspace-switcher";

export function SidebarContent({ email }: { email: string }) {
  const pathname = usePathname();
  const closeDrawer = () => useUi.getState().setDrawerOpen(false);

  return (
    <div className="flex h-full flex-col gap-5 p-3">
      <Link href="/overview" onClick={closeDrawer} className="px-1.5 pt-1.5" aria-label="Conduit home">
        <Logo />
      </Link>
      <WorkspaceSwitcher />
      <nav aria-label="Primary" className="flex flex-col gap-0.5">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              onClick={closeDrawer}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex items-center gap-2.5 rounded-control px-2.5 py-2 text-[13.5px] transition-colors",
                active ? "bg-surface-2 text-fg" : "text-fg-muted hover:bg-surface-2/60 hover:text-fg",
              )}
            >
              {active && (
                <span aria-hidden className="absolute -left-3 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r bg-signal" />
              )}
              <Icon className={cn(active ? "text-signal" : "text-fg-subtle group-hover:text-fg-muted")} />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto grid gap-3">
        <div className="flex items-center justify-between px-2.5 font-mono text-[11px] text-fg-subtle">
          <span>v0.1.0</span>
          <Badge tone="ok" dot>
            all systems up
          </Badge>
        </div>
        <div className="flex items-center gap-2 rounded-control border border-line p-2">
          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-medium uppercase">
            {email[0] ?? "?"}
          </span>
          <span className="min-w-0 flex-1 truncate text-[13px] text-fg-muted" title={email}>
            {email}
          </span>
          <form action={signOut}>
            <button type="submit" className="rounded px-1.5 py-1 text-xs text-fg-subtle hover:bg-surface-2 hover:text-fg">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({ email }: { email: string }) {
  return (
    <aside className="sticky top-0 hidden h-dvh border-r border-line bg-bg lg:block">
      <SidebarContent email={email} />
    </aside>
  );
}
