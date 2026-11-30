import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badgeStyles = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium leading-5",
  {
    variants: {
      tone: {
        neutral: "border-line text-fg-muted",
        signal: "border-signal/30 bg-signal-soft text-signal",
        ok: "border-ok/30 bg-ok/10 text-ok",
        warn: "border-warn/30 bg-warn/10 text-warn",
        danger: "border-danger/30 bg-danger/10 text-danger",
        info: "border-info/30 bg-info/10 text-info",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export function Badge({
  className,
  tone,
  dot,
  children,
  ...props
}: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeStyles> & { dot?: boolean }) {
  return (
    <span className={cn(badgeStyles({ tone }), className)} {...props}>
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/** HTTP status → tone, shared by logs, tester, and webhook deliveries. */
export function statusTone(code: number): VariantProps<typeof badgeStyles>["tone"] {
  if (code >= 500) return "danger";
  if (code >= 400) return "warn";
  if (code >= 300) return "info";
  return "ok";
}
