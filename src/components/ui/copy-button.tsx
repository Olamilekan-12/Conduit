"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { toast } from "@/stores/toasts";

export function CopyButton({ text, label, className }: { text: string; label: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy", "Select the text and copy it manually.");
    }
  }
  return (
    <Button size="sm" variant="ghost" onClick={copy} className={className} aria-label={copied ? `${label}, copied` : label}>
      {copied ? <CheckIcon className="size-4 text-ok" /> : <CopyIcon className="size-4" />}
      {copied ? "Copied" : label}
    </Button>
  );
}
