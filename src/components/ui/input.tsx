import type { InputHTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "@/lib/utils";

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  ref?: Ref<HTMLInputElement>;
  invalid?: boolean;
  leading?: ReactNode;
};

export function Input({ className, invalid, leading, ...props }: InputProps) {
  return (
    <div
      className={cn(
        "flex h-9 items-center gap-2 rounded-control border bg-surface px-3 text-sm transition-colors focus-within:border-signal focus-within:ring-[3px] focus-within:ring-signal/25",
        invalid ? "border-danger/60 focus-within:border-danger focus-within:ring-danger/25" : "border-line-strong",
        className,
      )}
    >
      {leading && <span className="text-fg-subtle">{leading}</span>}
      <input
        aria-invalid={invalid || undefined}
        className="h-full min-w-0 flex-1 bg-transparent outline-none focus-visible:outline-none placeholder:text-fg-subtle"
        {...props}
      />
    </div>
  );
}
