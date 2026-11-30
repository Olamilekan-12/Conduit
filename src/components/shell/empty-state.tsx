import type { ReactNode } from "react";

/** Custom illustration: a pipe with a gap, the signal dot waiting at the open end. */
function Gap() {
  return (
    <svg viewBox="0 0 160 64" fill="none" aria-hidden="true" className="h-16 w-40">
      <path d="M8 40h42a8 8 0 0 0 8-8V24a8 8 0 0 1 8-8h14" className="stroke-line-strong" strokeWidth="2" strokeLinecap="round" />
      <path d="M108 16h14a8 8 0 0 1 8 8v8a8 8 0 0 0 8 8h14" className="stroke-line-strong" strokeWidth="2" strokeLinecap="round" strokeDasharray="1 7" />
      <circle cx="92" cy="16" r="3.5" className="fill-signal" />
      <circle cx="8" cy="40" r="3" className="fill-bg stroke-line-strong" strokeWidth="2" />
    </svg>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="grid place-items-center rounded-panel border border-dashed border-line-strong px-6 py-16 text-center">
      <Gap />
      <h2 className="mt-5 text-base font-medium">{title}</h2>
      <p className="mt-1.5 max-w-sm text-sm text-fg-muted">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
