"use client";

import { useState } from "react";
import { AlertIcon, SpinnerIcon } from "@/components/icons";
import { Badge, statusTone } from "@/components/ui/badge";
import { CopyButton } from "@/components/ui/copy-button";
import { Segmented } from "@/components/ui/segmented";
import { formatJson, jsonProblem } from "@/lib/tester/json";
import { formatBytes } from "@/lib/tester/request";
import { Highlighted } from "./json-editor";

export type ResponseState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "done"; status: number; statusText: string; ms: number; bytes: number; headers: [string, string][]; body: string }
  | { kind: "failed"; reason: "cancelled" | "timeout" | "network"; ms: number };

const failure = {
  cancelled: { title: "Request cancelled", body: "You stopped it before a response arrived." },
  timeout: { title: "Timed out after 15 seconds", body: "No response came back in time. The server may be slow or unreachable." },
  network: { title: "The request could not be sent", body: "Check your connection and that the dev server is running." },
} as const;

export function ResponseViewer({ state }: { state: ResponseState }) {
  const [tab, setTab] = useState<"body" | "headers">("body");

  if (state.kind === "idle") {
    return (
      <div className="grid place-items-center rounded-control border border-dashed border-line-strong px-6 py-14 text-center">
        <p className="font-medium">No response yet</p>
        <p className="mt-1 max-w-sm text-sm text-fg-muted">
          Send a request to see the status, timing and body here. Press <kbd className="rounded border border-line-strong bg-surface-2 px-1 font-mono text-xs">⌘</kbd> <kbd className="rounded border border-line-strong bg-surface-2 px-1 font-mono text-xs">Enter</kbd> to send from anywhere in the form.
        </p>
      </div>
    );
  }

  if (state.kind === "sending") {
    return (
      <div role="status" className="grid gap-3 py-2" aria-label="Waiting for a response">
        <div className="flex items-center gap-2 text-sm text-fg-muted">
          <SpinnerIcon /> Waiting for a response
        </div>
        <div className="skeleton h-4 w-2/3" />
        <div className="skeleton h-24 w-full" />
      </div>
    );
  }

  if (state.kind === "failed") {
    const f = failure[state.reason];
    return (
      <div role="alert" className="flex items-start gap-3 rounded-control border border-danger/30 bg-danger/10 px-4 py-3 text-danger">
        <AlertIcon className="mt-0.5 size-4 shrink-0" />
        <div>
          <p className="text-sm font-medium">{f.title}</p>
          <p className="mt-0.5 text-[13px] opacity-90">{f.body}</p>
        </div>
      </div>
    );
  }

  const pretty = jsonProblem(state.body) === null && state.body.trim() ? (formatJson(state.body) ?? state.body) : state.body;
  const isJson = pretty !== state.body || (state.body.trim() !== "" && jsonProblem(state.body) === null);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Badge tone={statusTone(state.status)} className="text-xs">
          {state.status} {state.statusText}
        </Badge>
        <span className="font-mono text-xs text-fg-muted">{state.ms.toLocaleString("en-US")} ms</span>
        <span className="font-mono text-xs text-fg-muted">{formatBytes(state.bytes)}</span>
        <div className="ml-auto">
          <Segmented
            label="Response view"
            value={tab}
            onChange={setTab}
            options={[
              { value: "body", label: "Body" },
              { value: "headers", label: `Headers (${state.headers.length})` },
            ]}
          />
        </div>
      </div>

      {tab === "body" ? (
        <div className="relative">
          {state.body ? (
            <>
              <pre className="max-h-[28rem] overflow-auto rounded-control border border-line bg-bg p-3 font-mono text-[13px] leading-5 text-fg-muted" tabIndex={0} aria-label="Response body">
                {isJson ? <Highlighted text={pretty} /> : pretty}
              </pre>
              <div className="mt-1 flex justify-end">
                <CopyButton text={pretty} label="Copy body" />
              </div>
            </>
          ) : (
            <p className="rounded-control border border-line px-3 py-6 text-center text-[13px] text-fg-subtle">The response had no body.</p>
          )}
        </div>
      ) : (
        <dl className="grid grid-cols-[minmax(0,12rem)_1fr] gap-x-4 gap-y-1.5 rounded-control border border-line bg-bg p-3 font-mono text-xs">
          {state.headers.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="truncate text-fg-subtle" title={k}>
                {k}
              </dt>
              <dd className="break-all text-fg-muted">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
