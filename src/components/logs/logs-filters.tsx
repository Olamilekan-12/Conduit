"use client";

import { useEffect, useState } from "react";
import { SearchIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { METHOD_OPTIONS, RANGES, STATUS_OPTIONS, isFiltered, type LogFilters } from "@/lib/logs/filters";
import type { ApiKey } from "@/lib/supabase/types";

const selectClass = "h-9 rounded-control border border-line-strong bg-surface px-3 text-sm";

export function LogsFilters({ filters, keys, onChange, onClear }: { filters: LogFilters; keys: Pick<ApiKey, "id" | "name" | "prefix">[]; onChange: (patch: Partial<LogFilters>) => void; onClear: () => void }) {
  // Typing is local and instant; the URL (and the server round-trip) follows after a pause.
  const [q, setQ] = useState(filters.q);
  useEffect(() => {
    if (q === filters.q) return;
    const t = setTimeout(() => onChange({ q }), 300);
    return () => clearTimeout(t);
  }, [q, filters.q, onChange]);

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <Input className="w-full sm:w-64" leading={<SearchIcon className="size-4" />} placeholder="Search paths" aria-label="Search paths" value={q} onChange={(e) => setQ(e.target.value)} />
      <Segmented label="Status" value={filters.status} onChange={(status) => onChange({ status })} options={STATUS_OPTIONS.map((v) => ({ value: v, label: v === "all" ? "All" : v }))} />
      <select aria-label="Method" className={selectClass} value={filters.method} onChange={(e) => onChange({ method: e.target.value as LogFilters["method"] })}>
        {METHOD_OPTIONS.map((m) => (
          <option key={m} value={m}>
            {m === "all" ? "Any method" : m}
          </option>
        ))}
      </select>
      <select aria-label="API key" className={`${selectClass} max-w-48`} value={filters.key} onChange={(e) => onChange({ key: e.target.value })}>
        <option value="all">Any key</option>
        {keys.map((k) => (
          <option key={k.id} value={k.id}>
            {k.name}
          </option>
        ))}
      </select>
      <select aria-label="Time range" className={selectClass} value={filters.range} onChange={(e) => onChange({ range: e.target.value as LogFilters["range"] })}>
        {RANGES.map((r) => (
          <option key={r.value} value={r.value}>
            Last {r.label}
          </option>
        ))}
      </select>
      {isFiltered(filters) && (
        <Button variant="ghost" size="sm" onClick={() => { setQ(""); onClear(); }}>
          Clear filters
        </Button>
      )}
    </div>
  );
}
