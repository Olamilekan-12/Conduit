"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { PlusIcon, SearchIcon, SunIcon } from "@/components/icons";
import { toggleTheme } from "@/components/theme-toggle";
import { Kbd } from "@/components/ui/kbd";
import { Modal } from "@/components/ui/modal";
import { navItems } from "@/config/nav";
import { filterCommands, groupInOrder, type Command } from "@/lib/command-score";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui";

type Runnable = Command & { run: (router: ReturnType<typeof useRouter>) => void; icon?: React.ReactNode };

const commands: Runnable[] = [
  ...navItems.map<Runnable>(({ href, label, keywords, icon: Icon }) => ({
    id: `go:${href}`,
    label,
    group: "Go to",
    keywords,
    icon: <Icon className="size-4" />,
    run: (r) => r.push(href),
  })),
  {
    id: "act:new-key",
    label: "Create API key",
    group: "Actions",
    keywords: ["new", "generate", "add"],
    icon: <PlusIcon className="size-4" />,
    run: (r) => r.push("/keys?new=1"),
  },
  {
    id: "act:new-webhook",
    label: "Add webhook endpoint",
    group: "Actions",
    keywords: ["new", "subscribe", "register"],
    icon: <PlusIcon className="size-4" />,
    run: (r) => r.push("/webhooks?new=1"),
  },
  {
    id: "act:theme",
    label: "Toggle theme",
    group: "Actions",
    keywords: ["dark", "light", "appearance"],
    icon: <SunIcon className="size-4" />,
    run: () => toggleTheme(),
  },
];

function PaletteBody({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);

  const results = useMemo(() => groupInOrder(filterCommands(query, commands)), [query]);
  const clamped = Math.min(active, Math.max(results.length - 1, 0));

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [clamped, results]);

  function run(c: Runnable | undefined) {
    if (!c) return;
    onDone();
    c.run(router);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((clamped + 1) % Math.max(results.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((clamped - 1 + results.length) % Math.max(results.length, 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(results[clamped]);
    }
  }

  return (
    <div onKeyDown={onKeyDown}>
      <div className="flex items-center gap-3 border-b border-line px-4">
        <SearchIcon className="size-[18px] text-fg-subtle" />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={results[clamped] ? `${listId}-${clamped}` : undefined}
          aria-label="Search commands"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          placeholder="Type a page or action"
          className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-fg-subtle focus-visible:outline-none"
        />
        <Kbd>esc</Kbd>
      </div>

      <ul ref={listRef} id={listId} role="listbox" aria-label="Results" className="max-h-[min(22rem,55dvh)] overflow-y-auto p-2">
        {results.map((c, i) => {
          const header = c.group !== results[i - 1]?.group ? c.group : null;
          return (
            <li key={c.id} role="presentation">
              {header && (
                <div role="presentation" className="px-2.5 pb-1 pt-2.5 font-mono text-[11px] uppercase tracking-[0.1em] text-fg-subtle">
                  {header}
                </div>
              )}
              <div
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === clamped}
                onPointerMove={() => setActive(i)}
                onClick={() => run(c)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-control px-2.5 py-2 text-sm",
                  i === clamped ? "bg-surface-2 text-fg" : "text-fg-muted",
                )}
              >
                <span className="grid size-4 place-items-center text-fg-subtle">{c.icon}</span>
                {c.label}
              </div>
            </li>
          );
        })}
        {results.length === 0 && (
          <li role="presentation" className="px-3 py-8 text-center text-sm text-fg-subtle">
            Nothing matches &ldquo;{query}&rdquo;
          </li>
        )}
      </ul>
    </div>
  );
}

export function CommandPalette() {
  const open = useUi((s) => s.paletteOpen);
  const setOpen = useUi((s) => s.setPaletteOpen);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!useUi.getState().paletteOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  return (
    <Modal open={open} onClose={() => setOpen(false)} label="Command palette" placement="top">
      <PaletteBody onDone={() => setOpen(false)} />
    </Modal>
  );
}
