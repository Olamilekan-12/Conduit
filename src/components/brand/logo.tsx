import { cn } from "@/lib/utils";

/** Conduit mark: two terminals joined by a pipe that jogs through a right angle.
 *  The lower-right terminal is filled — the "live" end of the connection. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("size-7 shrink-0", className)}
    >
      <rect x="1.5" y="1.5" width="29" height="29" rx="8" className="fill-surface-2 stroke-line-strong" />
      <path
        d="M9 10.5h6.5a3 3 0 0 1 3 3v5a3 3 0 0 0 3 3H23"
        className="stroke-fg"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="9" cy="10.5" r="2.25" className="fill-bg stroke-fg" strokeWidth="2" />
      <circle cx="23" cy="21.5" r="3" className="fill-signal" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-[-0.02em]">conduit</span>
    </span>
  );
}
