"use client";

import { useState } from "react";
import { CopyButton } from "@/components/ui/copy-button";
import { Segmented } from "@/components/ui/segmented";
import type { Samples } from "@/lib/docs/samples";

const LABELS = { curl: "cURL", javascript: "JavaScript", python: "Python" } as const;

export function CodeTabs({ samples }: { samples: Samples }) {
  const [lang, setLang] = useState<keyof Samples>("curl");
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <Segmented label="Language" value={lang} onChange={setLang} options={(Object.keys(LABELS) as (keyof Samples)[]).map((k) => ({ value: k, label: LABELS[k] }))} />
        <CopyButton text={samples[lang]} label="Copy" />
      </div>
      <pre tabIndex={0} aria-label={`${LABELS[lang]} example`} className="max-h-80 overflow-auto rounded-control border border-line bg-bg p-3 font-mono text-[13px] leading-5 text-fg-muted">
        {samples[lang]}
      </pre>
    </div>
  );
}
