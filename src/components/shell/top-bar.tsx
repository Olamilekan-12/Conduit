"use client";

import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { MenuIcon, SearchIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { useModKey } from "@/lib/use-mod-key";
import { useUi } from "@/stores/ui";

export function TopBar() {
  const mod = useModKey();
  const setDrawerOpen = useUi((s) => s.setDrawerOpen);
  const setPaletteOpen = useUi((s) => s.setPaletteOpen);

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-bg/85 px-3 backdrop-blur sm:px-5">
      <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" onClick={() => setDrawerOpen(true)}>
        <MenuIcon />
      </Button>
      <Link href="/overview" aria-label="Conduit home" className="lg:hidden">
        <LogoMark />
      </Link>

      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        className="ml-auto flex h-9 items-center gap-2.5 rounded-control border border-line bg-surface px-3 text-sm text-fg-subtle transition-colors hover:border-line-strong max-sm:hidden sm:w-72 lg:ml-0 lg:w-80"
      >
        <SearchIcon className="size-4" />
        <span className="flex-1 text-left">Jump to…</span>
        <span className="flex gap-1" aria-hidden>
          <Kbd>{mod}</Kbd>
          <Kbd>K</Kbd>
        </span>
        <span className="sr-only">Open command palette</span>
      </button>

      <div className="ml-auto flex items-center gap-1 sm:ml-auto">
        <Button variant="ghost" size="icon" className="sm:hidden" aria-label="Search" onClick={() => setPaletteOpen(true)}>
          <SearchIcon />
        </Button>
        <ThemeToggle />
      </div>
    </header>
  );
}
