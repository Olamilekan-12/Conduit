"use client";

import { useId } from "react";

/** Native radios underneath: arrow-key navigation, form semantics and focus rings come for free. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: readonly { value: T; label: string }[];
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex w-fit rounded-control border border-line-strong bg-surface p-0.5">
      {options.map((o) => (
        <label key={o.value} className="cursor-pointer">
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="peer sr-only" />
          <span className="block rounded-md px-3 py-1 text-[13px] text-fg-muted transition-colors peer-checked:bg-surface-2 peer-checked:text-fg peer-focus-visible:outline-2 peer-focus-visible:outline-ring">
            {o.label}
          </span>
        </label>
      ))}
    </div>
  );
}
