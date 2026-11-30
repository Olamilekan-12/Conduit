"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { simulateTrafficAction } from "@/app/(console)/logs/actions";
import { EmptyState } from "@/components/shell/empty-state";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { isFiltered, matchesFilters, toParams, DEFAULT_FILTERS, type LogFilters } from "@/lib/logs/filters";
import { fetchLogs, type LogCursor, type LogPage } from "@/lib/logs/query";
import { createClient } from "@/lib/supabase/client";
import type { ApiKey, LogRow, RequestLog } from "@/lib/supabase/types";
import { useUrlParams } from "@/lib/use-url-params";
import { cn } from "@/lib/utils";
import { toast } from "@/stores/toasts";
import { LogDrawer } from "./log-drawer";
import { LogsFilters } from "./logs-filters";
import { LogsGrid, type GridHandle } from "./logs-grid";
import { useLiveTail } from "./use-live-tail";

const statusLabel = { off: "", connecting: "Connecting", live: "Live", error: "Reconnecting" } as const;
const dedupe = (rows: LogRow[]) => {
  const seen = new Set<number>();
  return rows.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
};

export function LogsView({ workspaceId, filters, since, canManage, keys, first }: { workspaceId: string; filters: LogFilters; since: string; canManage: boolean; keys: ApiKey[]; first: LogPage }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { setParams } = useUrlParams();
  const [pending, startTransition] = useTransition();
  const [simulating, startSim] = useTransition();
  const grid = useRef<GridHandle>(null);

  const [live, setLive] = useState(false);
  const [away, setAway] = useState(false);
  const [liveRows, setLiveRows] = useState<LogRow[]>([]);
  const [buffer, setBuffer] = useState<LogRow[]>([]);
  const [fresh, setFresh] = useState<Set<number>>(new Set());

  // Server state: the first page arrives rendered; later pages come straight from Supabase under RLS.
  const query = useInfiniteQuery({
    queryKey: ["logs", workspaceId, filters, since],
    initialPageParam: null as LogCursor | null,
    initialData: { pages: [first], pageParams: [null] },
    queryFn: ({ pageParam }) => fetchLogs(createClient(), workspaceId, filters, since, pageParam),
    getNextPageParam: (last) => last.next,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const rows = dedupe([...liveRows, ...query.data.pages.flatMap((p) => p.rows)]);

  const keyById = new Map(keys.map((k) => [k.id, k]));
  const keyName = (id: string | null) => (id ? (keyById.get(id)?.name ?? "Deleted key") : "No key");

  const flash = (ids: number[]) => {
    setFresh(new Set(ids));
    setTimeout(() => setFresh(new Set()), 1700);
  };

  const status = useLiveTail(workspaceId, live, (raw: RequestLog) => {
    if (!matchesFilters(raw, filters, since)) return;
    const row: LogRow = { id: raw.id, method: raw.method, path: raw.path, status: raw.status, latency_ms: raw.latency_ms, api_key_id: raw.api_key_id, created_at: raw.created_at };
    if (away) setBuffer((b) => dedupe([row, ...b]));
    else {
      setLiveRows((r) => dedupe([row, ...r]));
      flash([row.id]);
    }
  });

  function showBuffered() {
    setLiveRows((r) => dedupe([...buffer, ...r]));
    flash(buffer.map((b) => b.id));
    setBuffer([]);
    grid.current?.scrollToTop();
  }

  function update(patch: Partial<LogFilters>) {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(toParams({ ...filters, ...patch }))) if (v !== null) next.set(k, v);
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  const selectedId = params.get("log") ? Number(params.get("log")) : null;
  const selectedIndex = selectedId === null ? -1 : rows.findIndex((r) => r.id === selectedId);
  const open = (id: number) => setParams({ log: String(id) });
  const navigate = (d: -1 | 1) => {
    const target = rows[selectedIndex + d];
    if (target) open(target.id);
  };

  const filtered = isFiltered(filters);

  return (
    <>
      <PageHeader
        title="Request logs"
        description="Every request, newest first. Open one to see headers and bodies."
        actions={
          canManage && (
            <Button
              variant="secondary"
              disabled={simulating}
              onClick={() =>
                startSim(async () => {
                  const res = await simulateTrafficAction(workspaceId, 6);
                  if (!res.ok) toast.error("Could not simulate traffic", res.error);
                  else toast.success(`${res.data.inserted} requests simulated`, live ? "They are arriving live." : "Turn on Live to watch them arrive.");
                })
              }
            >
              Simulate traffic
            </Button>
          )
        }
      />

      <LogsFilters filters={filters} keys={keys} onChange={update} onClear={() => update(DEFAULT_FILTERS)} />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <Switch checked={live} onChange={setLive} label="Live tail" />
          {live && (
            <span role="status" className={cn("flex items-center gap-1.5 text-[13px]", status === "live" ? "text-ok" : status === "error" ? "text-danger" : "text-fg-subtle")}>
              <span aria-hidden className={cn("size-1.5 rounded-full bg-current", status === "live" && "animate-pulse")} />
              {statusLabel[status]}
            </span>
          )}
        </div>
        <p className="text-[13px] text-fg-subtle" aria-live="polite">
          {rows.length.toLocaleString("en-US")}
          {query.hasNextPage ? "+" : ""} requests{pending ? ", updating…" : ""}
        </p>
      </div>

      <div className="relative">
        {buffer.length > 0 && (
          <button
            type="button"
            onClick={showBuffered}
            className="absolute left-1/2 top-12 z-20 -translate-x-1/2 rounded-full bg-signal px-4 py-1.5 text-[13px] font-medium text-signal-fg shadow-[0_8px_24px_-6px_rgb(0_0_0/0.5)] hover:brightness-110"
          >
            {buffer.length} new {buffer.length === 1 ? "request" : "requests"}
          </button>
        )}

        {query.isError ? (
          <div role="alert" className="grid place-items-center rounded-panel border border-danger/30 bg-danger/5 px-6 py-14 text-center">
            <p className="font-medium">Could not load more requests</p>
            <p className="mt-1 text-sm text-fg-muted">{query.error.message}</p>
            <Button className="mt-4" variant="secondary" onClick={() => query.fetchNextPage()}>
              Retry
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={filtered ? "No requests match" : "No requests logged"}
            body={filtered ? "Try a wider time range or clear a filter." : "Requests show up here as they arrive."}
            action={filtered && <Button onClick={() => update(DEFAULT_FILTERS)}>Clear filters</Button>}
          />
        ) : (
          <div aria-busy={pending} className={cn("transition-opacity duration-200", pending && "opacity-60")}>
            <LogsGrid
              ref={grid}
              rows={rows}
              keyName={keyName}
              selectedId={selectedId}
              fresh={fresh}
              hasMore={Boolean(query.hasNextPage)}
              loadingMore={query.isFetchingNextPage}
              onLoadMore={() => void query.fetchNextPage()}
              onOpen={open}
              onAwayChange={setAway}
            />
          </div>
        )}
      </div>

      <LogDrawer
        id={selectedId}
        row={selectedIndex >= 0 ? rows[selectedIndex] : undefined}
        keyName={selectedIndex >= 0 ? keyName(rows[selectedIndex].api_key_id) : ""}
        canPrev={selectedIndex > 0}
        canNext={selectedIndex >= 0 && selectedIndex < rows.length - 1}
        onNavigate={navigate}
        onClose={() => setParams({ log: null })}
      />
    </>
  );
}
