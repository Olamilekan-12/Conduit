"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { formatJson, jsonProblem, tokenizeJson, type TokenKind } from "@/lib/tester/json";
import { cn } from "@/lib/utils";

export const tokenClass: Record<TokenKind, string> = {
  key: "text-fg",
  string: "text-ok",
  number: "text-warn",
  literal: "text-info",
  punct: "text-fg-subtle",
  space: "",
  other: "text-danger",
};

/** The text metrics must match exactly between the textarea and the highlighted copy under it. */
const SHARED = "m-0 whitespace-pre p-3 font-mono text-[13px] leading-5 tracking-normal";

export function Highlighted({ text, className }: { text: string; className?: string }) {
  return (
    <>
      {tokenizeJson(text).map((t, i) => (
        <span key={i} className={cn(tokenClass[t.kind], className)}>
          {t.text}
        </span>
      ))}
    </>
  );
}

/**
 * A transparent textarea over a syntax-highlighted copy of its own text. No editor library: the
 * textarea keeps native caret, selection, undo and mobile keyboards, and the layer behind it only paints.
 */
export function JsonEditor({ id, label, value, onChange, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  const layer = useRef<HTMLPreElement>(null);
  const problem = jsonProblem(value);
  const formatted = problem ? null : formatJson(value);
  const lines = value ? value.split("\n").length : 0;

  return (
    <div>
      <div className={cn("relative rounded-control border bg-bg transition-colors focus-within:border-signal focus-within:ring-[3px] focus-within:ring-signal/25", problem ? "border-danger/60" : "border-line-strong")}>
        <pre ref={layer} aria-hidden="true" className={cn(SHARED, "pointer-events-none absolute inset-0 overflow-hidden")}>
          <Highlighted text={value} />
          {"\n"}
        </pre>
        <textarea
          id={id}
          aria-label={label}
          aria-invalid={problem ? true : undefined}
          aria-describedby={`${id}-status`}
          value={value}
          placeholder={placeholder}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          onChange={(e) => onChange(e.target.value)}
          onScroll={(e) => {
            if (!layer.current) return;
            layer.current.scrollTop = e.currentTarget.scrollTop;
            layer.current.scrollLeft = e.currentTarget.scrollLeft;
          }}
          className={cn(SHARED, "relative block min-h-44 w-full resize-y overflow-auto bg-transparent text-transparent caret-fg outline-none placeholder:text-fg-subtle focus-visible:outline-none")}
        />
      </div>
      <div id={`${id}-status`} aria-live="polite" className="mt-1.5 flex min-h-8 items-center justify-between gap-3 text-[13px]">
        {problem ? (
          <p className="text-danger">
            Line {problem.line}, column {problem.column}: {problem.message}
          </p>
        ) : value.trim() ? (
          <p className="text-fg-subtle">Valid JSON · {lines} {lines === 1 ? "line" : "lines"}</p>
        ) : (
          <p className="text-fg-subtle">Optional. Sent as application/json.</p>
        )}
        {formatted && formatted !== value && (
          <Button size="sm" variant="ghost" onClick={() => onChange(formatted)}>
            Format
          </Button>
        )}
      </div>
    </div>
  );
}
