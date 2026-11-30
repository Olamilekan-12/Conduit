"use client";

import { useState } from "react";
import { AlertIcon, CheckIcon, CopyIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/stores/toasts";

export function SecretReveal({ open, name, secret, rotated, onClose, noun = "Key" }: { open: boolean; name: string; secret: string; rotated?: boolean; onClose: () => void; noun?: string }) {
  return (
    // Not dismissible: Escape or a stray click must not throw away the only copy of the secret.
    <Modal open={open} onClose={onClose} label={`New ${noun.toLowerCase()}`} dismissible={false}>
      <Body name={name} secret={secret} rotated={rotated} noun={noun} onClose={onClose} />
    </Modal>
  );
}

function Body({ name, secret, rotated, noun, onClose }: { name: string; secret: string; rotated?: boolean; noun: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy", "Select the key and copy it manually.");
    }
  }

  return (
    <div className="grid gap-4 p-5">
      <div>
        <h2 className="text-lg font-medium tracking-[-0.02em]">{rotated ? `${noun} rotated` : `${noun} created`}</h2>
        <p className="mt-1 text-sm text-fg-muted">
          <span className="text-fg">{name}</span> is ready.{rotated && ` The previous ${noun.toLowerCase()} no longer works.`}
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-control border border-warn/30 bg-warn/10 px-3 py-2.5 text-[13px] text-warn">
        <AlertIcon className="mt-px size-4 shrink-0" />
        <p>This is the only time the full {noun.toLowerCase()} is shown. Copy it now and store it in your secret manager.</p>
      </div>

      <div className="flex items-center gap-2 rounded-control border border-line-strong bg-bg p-1.5 pl-3">
        <code className="min-w-0 flex-1 select-all break-all font-mono text-[13px]" data-testid="secret">
          {secret}
        </code>
        <Button size="sm" variant={copied ? "primary" : "secondary"} onClick={copy} className="shrink-0" aria-label={copied ? "Copied" : `Copy ${noun.toLowerCase()}`}>
          {copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p aria-live="polite" className="sr-only">
        {copied ? "Copied to clipboard" : ""}
      </p>

      <div className="flex justify-end">
        <Button variant="primary" onClick={onClose}>
          I have saved it
        </Button>
      </div>
    </div>
  );
}
