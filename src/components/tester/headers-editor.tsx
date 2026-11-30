"use client";

import { CloseIcon, PlusIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { isForbiddenHeader, isSecretHeader, isValidHeaderName, type HeaderRow } from "@/lib/tester/request";
import { cn } from "@/lib/utils";

const input = "h-9 min-w-0 rounded-control border border-line-strong bg-surface px-3 font-mono text-[13px] outline-none transition-colors placeholder:text-fg-subtle focus-visible:border-signal focus-visible:ring-[3px] focus-visible:ring-signal/25 focus-visible:outline-none";

function note(row: HeaderRow): string | null {
  const k = row.key.trim();
  if (!k) return null;
  if (!isValidHeaderName(k)) return "That is not a valid header name.";
  if (isForbiddenHeader(k)) return "Browsers set this header themselves, so it will not be sent.";
  if (isSecretHeader(k)) return "Credential headers are never saved. The key field above is the safer place for this.";
  return null;
}

export function HeadersEditor({ rows, onChange }: { rows: HeaderRow[]; onChange: (rows: HeaderRow[]) => void }) {
  const update = (id: string, patch: Partial<HeaderRow>) => onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  return (
    <div>
      {rows.length === 0 ? (
        <p className="py-4 text-[13px] text-fg-subtle">No custom headers. Content-Type and Authorization are added for you.</p>
      ) : (
        <ul className="grid gap-2">
          {rows.map((r, i) => {
            const warn = note(r);
            return (
              <li key={r.id}>
                <div className="flex items-center gap-2">
                  <input type="checkbox" checked={r.enabled} onChange={(e) => update(r.id, { enabled: e.target.checked })} aria-label={`Send header ${i + 1}`} className="size-4 shrink-0 accent-signal" />
                  <input aria-label={`Header ${i + 1} name`} placeholder="Header" value={r.key} onChange={(e) => update(r.id, { key: e.target.value })} className={cn(input, "w-2/5", !r.enabled && "opacity-50")} autoComplete="off" spellCheck={false} />
                  <input aria-label={`Header ${i + 1} value`} placeholder="Value" value={r.value} onChange={(e) => update(r.id, { value: e.target.value })} className={cn(input, "flex-1", !r.enabled && "opacity-50")} autoComplete="off" spellCheck={false} />
                  <Button size="icon" variant="ghost" aria-label={`Remove header ${i + 1}`} onClick={() => onChange(rows.filter((x) => x.id !== r.id))}>
                    <CloseIcon className="size-4" />
                  </Button>
                </div>
                {warn && <p className="mt-1 pl-6 text-xs text-warn">{warn}</p>}
              </li>
            );
          })}
        </ul>
      )}
      <Button size="sm" variant="ghost" className="mt-2" onClick={() => onChange([...rows, { id: crypto.randomUUID(), key: "", value: "", enabled: true }])}>
        <PlusIcon className="size-4" />
        Add header
      </Button>
    </div>
  );
}
