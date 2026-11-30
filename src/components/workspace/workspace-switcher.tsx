"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { CheckIcon, UnfoldIcon } from "@/components/icons";
import { setActiveWorkspace } from "@/app/(console)/actions";
import { useWorkspaces } from "@/components/workspace/workspace-provider";
import { toast } from "@/stores/toasts";
import { cn } from "@/lib/utils";
import { workspaceHue, type WorkspaceSummary } from "@/lib/workspace-types";

function Tile({ ws, className }: { ws: WorkspaceSummary; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("grid size-7 shrink-0 place-items-center rounded-md text-[13px] font-semibold", className)}
      style={{
        background: `oklch(0.3 0.06 ${workspaceHue(ws.id)})`,
        color: `oklch(0.9 0.12 ${workspaceHue(ws.id)})`,
      }}
    >
      {ws.name[0]}
    </span>
  );
}

export function WorkspaceSwitcher() {
  const { workspaces, active: current } = useWorkspaces();
  const [pending, startTransition] = useTransition();

  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    items.current[workspaces.findIndex((w) => w.id === current.id)]?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open, current.id, workspaces]);

  function onMenuKey(e: React.KeyboardEvent) {
    const idx = items.current.findIndex((el) => el === document.activeElement);
    const move = (to: number) => {
      e.preventDefault();
      items.current[(to + workspaces.length) % workspaces.length]?.focus();
    };
    if (e.key === "ArrowDown") move(idx + 1);
    else if (e.key === "ArrowUp") move(idx - 1);
    else if (e.key === "Home") move(0);
    else if (e.key === "End") move(workspaces.length - 1);
    else if (e.key === "Escape") {
      setOpen(false);
      trigger.current?.focus();
    } else if (e.key === "Tab") setOpen(false);
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2.5 rounded-control border border-line bg-surface px-2.5 py-2 text-left transition-colors hover:border-line-strong"
      >
        <Tile ws={current} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium leading-tight">{current.name}</span>
          <span className="block font-mono text-[11px] capitalize text-fg-subtle">{pending ? "Switching…" : current.plan}</span>
        </span>
        <UnfoldIcon className="size-4 text-fg-subtle" />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Workspaces"
          onKeyDown={onMenuKey}
          className="absolute inset-x-0 top-[calc(100%+6px)] z-30 rounded-panel border border-line-strong bg-surface p-1 shadow-[0_12px_32px_-8px_rgb(0_0_0/0.5)]"
        >
          {workspaces.map((w, i) => (
            <button
              key={w.id}
              ref={(el) => {
                items.current[i] = el;
              }}
              role="menuitemradio"
              aria-checked={w.id === current.id}
              type="button"
              onClick={() => {
                setOpen(false);
                trigger.current?.focus();
                if (w.id === current.id) return;
                startTransition(async () => {
                  const res = await setActiveWorkspace(w.id);
                  if (!res.ok) toast.error("Could not switch workspace", res.error);
                });
              }}
              className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px] outline-none hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-signal/50"
            >
              <Tile ws={w} className="size-6 text-xs" />
              <span className="flex-1 truncate">{w.name}</span>
              {w.id === current.id && <CheckIcon className="size-4 text-signal" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
