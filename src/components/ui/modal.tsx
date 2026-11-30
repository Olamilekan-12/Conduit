"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Placement = "top" | "left" | "right";

const placements: Record<Placement, string> = {
  top: "mx-auto mt-[10vh] mb-auto w-[min(40rem,calc(100vw-1.5rem))] rounded-panel border border-line-strong",
  left: "m-0 h-dvh max-h-none w-[min(19rem,88vw)] border-r border-line-strong",
  right: "my-0 ml-auto mr-0 h-dvh max-h-none w-[min(36rem,100vw)] border-l border-line-strong",
};

/** Thin wrapper over the native <dialog>: focus trap, Escape and inert background come from the platform. */
export function Modal({
  open,
  onClose,
  label,
  placement = "top",
  dismissible = true,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  placement?: Placement;
  /** false blocks Escape and backdrop clicks, for moments like a one-time secret. */
  dismissible?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // <dialog> also fires "close" when we call close() ourselves, asynchronously. By then `open` is
  // already false, so only a close that happens while still open counts as the user's doing.
  // Without this, handing off from one dialog to the next would run the first one's onClose and
  // clobber the state the handoff just set.
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      data-modal={placement}
      onClose={() => openRef.current && onClose()}
      onCancel={(e) => !dismissible && e.preventDefault()}
      onClick={(e) => dismissible && e.target === ref.current && onClose()}
      className={cn(
        "bg-surface p-0 text-fg backdrop:bg-black/60 backdrop:backdrop-blur-[2px]",
        placements[placement],
        className,
      )}
    >
      {open && children}
    </dialog>
  );
}
