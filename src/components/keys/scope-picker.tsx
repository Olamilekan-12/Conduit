"use client";

import { READ_SCOPES, ALL_SCOPES, RESOURCES, scopeId, type ScopeLevel } from "@/config/scopes";
import { Button } from "@/components/ui/button";

export function ScopePicker({ value, onChange, error }: { value: string[]; onChange: (v: string[]) => void; error?: string }) {
  const set = new Set(value);
  const toggle = (id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  };
  const levels: ScopeLevel[] = ["read", "write"];

  return (
    <fieldset aria-describedby={error ? "scopes-error" : undefined}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <legend className="text-[13px] font-medium">Permissions</legend>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => onChange(READ_SCOPES)}>
            Read only
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onChange(ALL_SCOPES)}>
            Full access
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onChange([])}>
            Clear
          </Button>
        </div>
      </div>
      <div className="divide-y divide-line rounded-control border border-line-strong">
        {RESOURCES.map((r) => (
          <div key={r.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4 px-3 py-2">
            <div className="min-w-0">
              <p className="text-sm">{r.label}</p>
              <p className="truncate text-xs text-fg-subtle">{r.hint}</p>
            </div>
            {levels.map((level) => {
              const id = scopeId(r.id, level);
              return (
                <label key={id} className="flex cursor-pointer items-center gap-1.5 text-[13px] capitalize text-fg-muted">
                  <input type="checkbox" checked={set.has(id)} onChange={() => toggle(id)} className="size-4 accent-signal" aria-label={`${r.label}, ${level}`} />
                  {level}
                </label>
              );
            })}
          </div>
        ))}
      </div>
      {error && (
        <p id="scopes-error" role="alert" className="mt-1.5 text-[13px] text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
