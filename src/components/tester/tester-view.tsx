"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { createKeyAction } from "@/app/(console)/keys/actions";
import { deleteSavedAction, saveRequestAction } from "@/app/(console)/tester/actions";
import { PasswordInput } from "@/components/auth/password-input";
import { CloseIcon, SpinnerIcon } from "@/components/icons";
import { PageHeader } from "@/components/shell/page-header";
import { Badge, statusTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { ALL_SCOPES } from "@/config/scopes";
import { EXAMPLES, type Example } from "@/config/examples";
import { timeAgo } from "@/lib/format";
import { unwrap } from "@/lib/result";
import { createClient } from "@/lib/supabase/client";
import { SAVED_COLUMNS, type HttpMethod, type SavedRequest } from "@/lib/supabase/types";
import { jsonProblem } from "@/lib/tester/json";
import { BASE_PATH, buildHeaders, hasBody, METHODS, resolvePath, savedRequestSchema, toCurl, type HeaderRow } from "@/lib/tester/request";
import { toast } from "@/stores/toasts";
import { cn } from "@/lib/utils";
import { HeadersEditor } from "./headers-editor";
import { JsonEditor } from "./json-editor";
import { ResponseViewer, type ResponseState } from "./response-viewer";
import { useHistory } from "./use-history";

const methodColor: Record<HttpMethod, string> = { GET: "text-info", POST: "text-ok", PUT: "text-warn", PATCH: "text-warn", DELETE: "text-danger" };
const TIMEOUT_MS = 15_000;
const newRow = (key = "", value = ""): HeaderRow => ({ id: crypto.randomUUID(), key, value, enabled: true });

export function TesterView({ workspaceId, userId, canManage, canSave, initialSaved, initial }: { workspaceId: string; userId: string; canManage: boolean; canSave: boolean; initialSaved: SavedRequest[]; initial: { method: HttpMethod; path: string; body: string } | null }) {
  const qc = useQueryClient();
  const history = useHistory(workspaceId);

  const [method, setMethod] = useState<HttpMethod>(initial?.method ?? "GET");
  const [path, setPath] = useState(initial?.path ?? "/balance");
  const [rows, setRows] = useState<HeaderRow[]>([]);
  const [body, setBody] = useState(initial?.body ?? "");
  const [secret, setSecret] = useState("");
  const [reqTab, setReqTab] = useState<"body" | "headers">(initial && !hasBody(initial.method) ? "headers" : "body");
  const [rail, setRail] = useState<"history" | "saved">("history");
  const [pathError, setPathError] = useState<string | null>(null);
  const [res, setRes] = useState<ResponseState>({ kind: "idle" });
  const [saving, setSaving] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const timedOut = useRef(false);

  const sending = res.kind === "sending";
  const bodyProblem = hasBody(method) && body.trim() ? jsonProblem(body) : null;

  async function send() {
    if (sending) return;
    const p = resolvePath(path);
    if (!p.ok) return setPathError(p.error);
    setPathError(null);

    const ctrl = new AbortController();
    abort.current = ctrl;
    timedOut.current = false;
    const timer = setTimeout(() => {
      timedOut.current = true;
      ctrl.abort();
    }, TIMEOUT_MS);

    setRes({ kind: "sending" });
    const t0 = performance.now();
    const sentBody = hasBody(method) && body.trim() ? body : undefined;
    try {
      const r = await fetch(`${BASE_PATH}${p.path}`, { method, headers: buildHeaders(rows, secret, body, method), body: sentBody, signal: ctrl.signal, cache: "no-store" });
      const text = await r.text();
      const ms = Math.round(performance.now() - t0);
      setRes({ kind: "done", status: r.status, statusText: r.statusText || "", ms, bytes: new TextEncoder().encode(text).length, headers: [...r.headers.entries()], body: text });
      history.push({ id: crypto.randomUUID(), at: Date.now(), method, path: p.path, body: sentBody ?? "", headers: rows.filter((h) => h.key.trim()).map(({ key, value }) => ({ key, value })), status: r.status, ms });
    } catch {
      setRes({ kind: "failed", reason: timedOut.current ? "timeout" : ctrl.signal.aborted ? "cancelled" : "network", ms: Math.round(performance.now() - t0) });
    } finally {
      clearTimeout(timer);
      abort.current = null;
    }
  }

  function load(r: { method: HttpMethod; path: string; body: string | null; headers: { key: string; value: string }[] }) {
    setMethod(r.method);
    setPath(r.path);
    setBody(r.body ?? "");
    setRows(r.headers.map((h) => newRow(h.key, h.value)));
    setReqTab(hasBody(r.method) ? "body" : "headers");
    setPathError(null);
  }
  const loadExample = (ex: Example) => load({ method: ex.method, path: ex.path, body: ex.body ?? "", headers: [] });

  const scratch = useMutation({
    mutationFn: async () => unwrap(await createKeyAction(workspaceId, { name: "Tester scratch key", environment: "test", scopes: ALL_SCOPES, expiry: "30" })),
    onSuccess: ({ secret: s, key }) => {
      setSecret(s);
      toast.success("Test key created", `${key.prefix}… is filled in and expires in 30 days. It is on your API keys page.`);
    },
    onError: (e) => toast.error("Could not create a key", e.message),
  });

  const savedKey = ["saved", workspaceId] as const;
  const saved = useQuery({
    queryKey: savedKey,
    initialData: initialSaved,
    queryFn: async () => {
      const { data, error } = await createClient().from("saved_requests").select(SAVED_COLUMNS).eq("workspace_id", workspaceId).order("created_at", { ascending: false }).order("id");
      if (error) throw error;
      return data as SavedRequest[];
    },
  });
  const removeSaved = useMutation({
    mutationFn: async (id: string) => unwrap(await deleteSavedAction(id)),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: savedKey });
      const previous = qc.getQueryData<SavedRequest[]>(savedKey);
      qc.setQueryData<SavedRequest[]>(savedKey, (old = []) => old.filter((s) => s.id !== id));
      return { previous };
    },
    onError: (e, _id, ctx) => {
      if (ctx?.previous) qc.setQueryData(savedKey, ctx.previous);
      toast.error("Could not delete it", e.message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: savedKey }),
  });

  const curlHeaders = buildHeaders(rows, secret || "x", body, method);
  const curl = toCurl({ method, path: resolvePath(path).ok ? path.trim() : "/", headers: curlHeaders, body, origin: typeof window === "undefined" ? "" : window.location.origin });

  return (
    <>
      <PageHeader
        title="API tester"
        description="Send real requests to the Conduit API with your own keys. Every call shows up in Request logs."
        actions={
          <select aria-label="Load an example" className="h-9 w-full min-w-0 max-w-full truncate rounded-control border border-line-strong bg-surface px-3 text-sm sm:w-72" value="" onChange={(e) => { const ex = EXAMPLES.find((x) => x.id === e.target.value); if (ex) loadExample(ex); }}>
            <option value="">Load an example…</option>
            {EXAMPLES.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.label} ({ex.hint})
              </option>
            ))}
          </select>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4" onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); void send(); } }}>
          <section className="min-w-0 rounded-panel border border-line bg-surface p-4 sm:p-5" aria-label="Request">
            <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="grid grid-cols-[minmax(0,1fr)] gap-4">
              <div className="flex flex-wrap items-start gap-2">
                <select aria-label="HTTP method" value={method} onChange={(e) => { const m = e.target.value as HttpMethod; setMethod(m); if (!hasBody(m)) setReqTab("headers"); }} className={cn("h-9 rounded-control border border-line-strong bg-surface px-3 font-mono text-[13px] font-medium", methodColor[method])}>
                  {METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <div className="min-w-0 flex-1">
                  <Input aria-label="Request path" aria-describedby={pathError ? "path-error" : undefined} invalid={Boolean(pathError)} value={path} onChange={(e) => { setPath(e.target.value); setPathError(null); }} spellCheck={false} autoComplete="off" leading={<span className="font-mono text-[13px]">{BASE_PATH}</span>} className="font-mono text-[13px]" />
                  {pathError && (
                    <p id="path-error" role="alert" className="mt-1 text-[13px] text-danger">
                      {pathError}
                    </p>
                  )}
                </div>
                {sending ? (
                  <Button variant="danger" onClick={() => abort.current?.abort()}>
                    <CloseIcon className="size-4" />
                    Cancel
                  </Button>
                ) : (
                  <Button type="submit" variant="primary">
                    Send
                  </Button>
                )}
              </div>

              <Field id="tester-key" label="API key" hint="Kept in memory only. It is never saved to history or shared requests, and a reload clears it.">
                <div className="flex flex-wrap gap-2">
                  <div className="min-w-[14rem] flex-1">
                    <PasswordInput id="tester-key" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="sk_test_…" autoComplete="off" spellCheck={false} className="font-mono text-[13px]" />
                  </div>
                  {canManage && (
                    <Button onClick={() => scratch.mutate()} disabled={scratch.isPending} title="Creates a test key with every scope that expires in 30 days">
                      {scratch.isPending && <SpinnerIcon />}
                      Generate test key
                    </Button>
                  )}
                </div>
              </Field>

              <div>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <Segmented label="Request section" value={reqTab} onChange={setReqTab} options={[{ value: "body", label: "Body" }, { value: "headers", label: `Headers${rows.length ? ` (${rows.filter((r) => r.enabled && r.key.trim()).length})` : ""}` }]} />
                  <div className="flex items-center gap-1">
                    <CopyButton text={curl} label="Copy as cURL" />
                    {canSave && (
                      <Button size="sm" variant="ghost" onClick={() => setSaving(true)}>
                        Save
                      </Button>
                    )}
                  </div>
                </div>
                {reqTab === "body" ? (
                  hasBody(method) ? (
                    <JsonEditor id="tester-body" label="Request body" value={body} onChange={setBody} placeholder={'{\n  "amount": 2400,\n  "currency": "usd"\n}'} />
                  ) : (
                    <p className="rounded-control border border-dashed border-line-strong px-3 py-8 text-center text-[13px] text-fg-subtle">{method} requests do not send a body.</p>
                  )
                ) : (
                  <HeadersEditor rows={rows} onChange={setRows} />
                )}
                {bodyProblem && <p className="mt-1 text-xs text-warn">The body is not valid JSON. You can still send it to see how the API reacts.</p>}
              </div>
            </form>
          </section>

          <section className="min-w-0 rounded-panel border border-line bg-surface p-4 sm:p-5" aria-label="Response" aria-busy={sending}>
            <h2 className="mb-3 text-[15px] font-medium">Response</h2>
            <ResponseViewer state={res} />
          </section>
        </div>

        <aside className="min-w-0 content-start rounded-panel border border-line bg-surface p-4" aria-label="History and saved requests">
          <div className="mb-3 flex items-center justify-between gap-2">
            <Segmented label="Library" value={rail} onChange={setRail} options={[{ value: "history", label: "History" }, { value: "saved", label: `Saved${saved.data.length ? ` (${saved.data.length})` : ""}` }]} />
            {rail === "history" && history.entries.length > 0 && (
              <Button size="sm" variant="ghost" onClick={history.clear}>
                Clear
              </Button>
            )}
          </div>

          {rail === "history" ? (
            history.entries.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-fg-subtle">Requests you send appear here. They stay in this browser.</p>
            ) : (
              <ul className="grid gap-0.5">
                {history.entries.map((h) => (
                  <li key={h.id}>
                    <button type="button" onClick={() => load({ ...h, headers: h.headers })} className="flex w-full items-center gap-2 rounded-control px-2 py-2 text-left hover:bg-surface-2">
                      <span className={cn("w-12 shrink-0 font-mono text-xs font-medium", methodColor[h.method])}>{h.method}</span>
                      <span className="min-w-0 flex-1 truncate font-mono text-xs">{h.path}</span>
                      {h.status !== null && <Badge tone={statusTone(h.status)}>{h.status}</Badge>}
                    </button>
                    <p className="-mt-1 px-2 pb-1 pl-16 text-[11px] text-fg-subtle" suppressHydrationWarning>
                      {timeAgo(new Date(h.at).toISOString())}
                      {h.ms !== null && ` · ${h.ms} ms`}
                    </p>
                  </li>
                ))}
              </ul>
            )
          ) : saved.data.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-fg-subtle">{canSave ? "Save a request to share it with your team." : "Nothing saved yet."}</p>
          ) : (
            <ul className="grid gap-0.5">
              {saved.data.map((s) => (
                <li key={s.id} className="group flex items-center gap-1 rounded-control hover:bg-surface-2">
                  <button type="button" onClick={() => load({ ...s, headers: s.headers })} className="min-w-0 flex-1 px-2 py-2 text-left">
                    <p className="truncate text-[13px]">{s.name}</p>
                    <p className="truncate font-mono text-[11px] text-fg-subtle">
                      <span className={methodColor[s.method]}>{s.method}</span> {s.path}
                    </p>
                  </button>
                  {(s.created_by === userId || canManage) && (
                    <Button size="icon" variant="ghost" aria-label={`Delete ${s.name}`} className="opacity-0 focus-visible:opacity-100 group-hover:opacity-100" onClick={() => removeSaved.mutate(s.id)}>
                      <CloseIcon className="size-4" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      <SaveDialog
        open={saving}
        onClose={() => setSaving(false)}
        draft={{ method, path: path.trim(), headers: rows.filter((r) => r.key.trim()).map(({ key, value }) => ({ key, value })), body }}
        workspaceId={workspaceId}
        onSaved={(s) => {
          qc.setQueryData<SavedRequest[]>(savedKey, (old = []) => [s, ...old]);
          setRail("saved");
          setSaving(false);
          toast.success("Request saved", "Everyone in this workspace can load it.");
        }}
      />
    </>
  );
}

function SaveDialog({ open, onClose, draft, workspaceId, onSaved }: { open: boolean; onClose: () => void; draft: { method: HttpMethod; path: string; headers: { key: string; value: string }[]; body: string }; workspaceId: string; onSaved: (s: SavedRequest) => void }) {
  return (
    <Modal open={open} onClose={onClose} label="Save request" className="w-[min(26rem,calc(100vw-1.5rem))]">
      <SaveForm draft={draft} workspaceId={workspaceId} onClose={onClose} onSaved={onSaved} />
    </Modal>
  );
}

function SaveForm({ draft, workspaceId, onClose, onSaved }: { draft: { method: HttpMethod; path: string; headers: { key: string; value: string }[]; body: string }; workspaceId: string; onClose: () => void; onSaved: (s: SavedRequest) => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: async () => {
      const parsed = savedRequestSchema.safeParse({ ...draft, name });
      if (!parsed.success) throw new Error(parsed.error.issues[0].message);
      return unwrap(await saveRequestAction(workspaceId, parsed.data));
    },
    onSuccess: onSaved,
    onError: (e) => setError(e.message),
  });
  const hasSecretHeader = draft.headers.some((h) => ["authorization", "cookie", "x-api-key", "proxy-authorization"].includes(h.key.trim().toLowerCase()));

  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="grid gap-4 p-5">
      <div>
        <h2 className="text-base font-medium">Save request</h2>
        <p className="mt-1 text-sm text-fg-muted">
          <span className="font-mono text-xs">{draft.method} {draft.path}</span>
        </p>
      </div>
      <Field id="save-name" label="Name" error={error ?? undefined}>
        <Input id="save-name" autoFocus value={name} onChange={(e) => { setName(e.target.value); setError(null); }} placeholder="Create a charge" invalid={Boolean(error)} aria-describedby={error ? "save-name-error" : undefined} />
      </Field>
      {hasSecretHeader && <p className="rounded-control border border-warn/30 bg-warn/10 px-3 py-2 text-[13px] text-warn">Credential headers are left out of saved requests.</p>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={save.isPending}>
          {save.isPending && <SpinnerIcon />}
          Save
        </Button>
      </div>
    </form>
  );
}
