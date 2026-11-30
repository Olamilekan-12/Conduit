"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type TocGroup = { label: string; items: { id: string; label: string; method?: string }[] };

const methodColor: Record<string, string> = { GET: "text-info", POST: "text-ok", PUT: "text-warn", PATCH: "text-warn", DELETE: "text-danger" };

/** Highlights the section nearest the top of the viewport. Pure progressive enhancement: anchors work without it. */
export function DocsToc({ groups }: { groups: TocGroup[] }) {
  const [active, setActive] = useState<string>("");

  useEffect(() => {
    const ids = groups.flatMap((g) => g.items.map((i) => i.id));
    const seen = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) seen.add(e.target.id);
          else seen.delete(e.target.id);
        }
        const first = ids.find((id) => seen.has(id));
        if (first) setActive(first);
      },
      { rootMargin: "-80px 0px -65% 0px" },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [groups]);

  const nav = (
    <nav aria-label="Documentation sections" className="grid gap-5 text-[13px]">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="mb-1.5 px-2 font-mono text-[11px] uppercase tracking-[0.1em] text-fg-subtle">{g.label}</p>
          <ul>
            {g.items.map((i) => (
              <li key={i.id}>
                <a href={`#${i.id}`} aria-current={active === i.id ? "location" : undefined} className={cn("flex items-center gap-2 rounded-control px-2 py-1.5 transition-colors hover:text-fg", active === i.id ? "bg-surface-2 text-fg" : "text-fg-muted")}>
                  {i.method && <span className={cn("w-9 shrink-0 font-mono text-[10px] font-medium", methodColor[i.method])}>{i.method}</span>}
                  <span className="truncate">{i.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <>
      <details className="rounded-panel border border-line bg-surface p-3 lg:hidden">
        <summary className="cursor-pointer select-none text-sm font-medium">On this page</summary>
        <div className="mt-3">{nav}</div>
      </details>
      <div className="sticky top-20 hidden max-h-[calc(100dvh-7rem)] overflow-y-auto pr-2 lg:block">{nav}</div>
    </>
  );
}
