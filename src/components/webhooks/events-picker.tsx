"use client";

import { Button } from "@/components/ui/button";
import { ALL_EVENTS, EVENT_GROUPS } from "@/config/events";

export function EventsPicker({ value, onChange, error }: { value: string[]; onChange: (v: string[]) => void; error?: string }) {
  const set = new Set(value);
  const toggle = (id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  };
  const toggleGroup = (ids: string[]) => {
    const all = ids.every((i) => set.has(i));
    const next = new Set(set);
    for (const i of ids) {
      if (all) next.delete(i);
      else next.add(i);
    }
    onChange([...next]);
  };

  return (
    <fieldset aria-describedby={error ? "events-error" : undefined}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <legend className="text-[13px] font-medium">Events</legend>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => onChange(ALL_EVENTS)}>
            All events
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onChange([])}>
            Clear
          </Button>
        </div>
      </div>
      <div className="divide-y divide-line rounded-control border border-line-strong">
        {EVENT_GROUPS.map((g) => {
          const ids: string[] = g.events.map((e) => e.id);
          const allOn = ids.every((i) => set.has(i));
          return (
            <div key={g.id} className="px-3 py-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={allOn} onChange={() => toggleGroup(ids)} className="size-4 accent-signal" aria-label={`All ${g.label} events`} />
                {g.label}
              </label>
              <div className="mt-1.5 grid gap-1 pl-6">
                {g.events.map((e) => (
                  <label key={e.id} className="flex cursor-pointer items-baseline gap-2 text-[13px]">
                    <input type="checkbox" checked={set.has(e.id)} onChange={() => toggle(e.id)} className="size-3.5 translate-y-0.5 accent-signal" />
                    <span className="font-mono text-xs">{e.id}</span>
                    <span className="truncate text-fg-subtle">{e.hint}</span>
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {error && (
        <p id="events-error" role="alert" className="mt-1.5 text-[13px] text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
