"use client";

import { CheckIcon, CloseIcon, AlertIcon } from "@/components/icons";
import { cn } from "@/lib/utils";
import { useToasts } from "@/stores/toasts";

const tones = {
  success: { icon: CheckIcon, cls: "text-ok" },
  error: { icon: AlertIcon, cls: "text-danger" },
  info: { icon: AlertIcon, cls: "text-info" },
} as const;

/** One polite live region. Errors are announced assertively via role=alert on the item. */
export function ToastRegion() {
  const toasts = useToasts((s) => s.toasts);
  const dismiss = useToasts((s) => s.dismiss);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-3 z-[60] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-4 sm:bottom-4">
      {toasts.map((t) => {
        const { icon: Icon, cls } = tones[t.tone];
        return (
          <div
            key={t.id}
            role={t.tone === "error" ? "alert" : undefined}
            className="toast-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-panel border border-line-strong bg-surface p-3.5 shadow-[0_12px_32px_-8px_rgb(0_0_0/0.5)]"
          >
            <Icon className={cn("mt-px size-4", cls)} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{t.title}</p>
              {t.body && <p className="mt-0.5 text-[13px] text-fg-muted">{t.body}</p>}
            </div>
            <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss notification" className="-m-1 rounded p-1 text-fg-subtle hover:text-fg">
              <CloseIcon className="size-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
