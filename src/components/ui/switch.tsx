"use client";

import { cn } from "@/lib/utils";

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group inline-flex items-center gap-2.5 rounded text-[13px] text-fg-muted hover:text-fg"
    >
      <span className={cn("relative h-5 w-9 rounded-full border transition-colors", checked ? "border-signal bg-signal" : "border-line-strong bg-surface-2")}>
        <span className={cn("absolute top-0.5 size-3.5 rounded-full transition-[left,background] duration-150", checked ? "left-[1.125rem] bg-signal-fg" : "left-0.5 bg-fg-subtle")} />
      </span>
      {label}
    </button>
  );
}
