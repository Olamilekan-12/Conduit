"use client";

import { SpinnerIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  tone = "danger",
  pending,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  tone?: "danger" | "primary";
  pending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} label={title} className="w-[min(26rem,calc(100vw-1.5rem))]">
      <div className="p-5">
        <h2 className="text-base font-medium">{title}</h2>
        <div className="mt-2 text-sm text-fg-muted">{body}</div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm} disabled={pending}>
            {pending && <SpinnerIcon />}
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
