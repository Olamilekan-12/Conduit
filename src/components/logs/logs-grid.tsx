"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { SpinnerIcon } from "@/components/icons";
import { Badge, statusTone } from "@/components/ui/badge";
import { clockTime, fullTime } from "@/lib/logs/format";
import { useMedia } from "@/lib/use-media";
import { computeWindow, scrollToReveal } from "@/lib/virtual";
import type { HttpMethod, LogRow } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";

export type GridHandle = { scrollToTop: () => void };

const methodColor: Record<HttpMethod, string> = { GET: "text-info", POST: "text-ok", PUT: "text-warn", PATCH: "text-warn", DELETE: "text-danger" };
const DESKTOP_ROW = 44;
const MOBILE_ROW = 76;
const HEADER = 36;
const COLS = "grid-cols-[6.5rem_4.5rem_minmax(0,1fr)_4.5rem_5.5rem_9rem]";

export function LogsGrid({
  rows,
  keyName,
  selectedId,
  fresh,
  hasMore,
  loadingMore,
  onLoadMore,
  onOpen,
  onAwayChange,
  ref,
}: {
  rows: LogRow[];
  keyName: (id: string | null) => string;
  selectedId: number | null;
  fresh: Set<number>;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onOpen: (id: number) => void;
  onAwayChange: (away: boolean) => void;
  ref?: Ref<GridHandle>;
}) {
  const desktop = useMedia("(min-width: 768px)");
  const rowH = desktop ? DESKTOP_ROW : MOBILE_ROW;
  const header = desktop ? HEADER : 0;
  const scroller = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState(560);
  const [active, setActive] = useState(0);

  useImperativeHandle(ref, () => ({ scrollToTop: () => scroller.current?.scrollTo({ top: 0 }) }));

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setViewport(e.contentRect.height));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const win = computeWindow(Math.max(scrollTop - header, 0), viewport, rowH, rows.length);
  const clampedActive = Math.min(active, Math.max(rows.length - 1, 0));

  // Ask for the next page a screenful before the end, so scrolling never visibly waits.
  useEffect(() => {
    if (hasMore && !loadingMore && win.end >= rows.length - 15) onLoadMore();
  }, [hasMore, loadingMore, win.end, rows.length, onLoadMore]);

  function move(next: number) {
    const i = Math.min(Math.max(next, 0), rows.length - 1);
    setActive(i);
    const el = scroller.current;
    if (!el) return;
    const top = scrollToReveal(i, el.scrollTop - header, el.clientHeight - header, rowH);
    if (top !== el.scrollTop - header) el.scrollTop = top + header;
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const page = Math.max(1, Math.floor(viewport / rowH) - 1);
    const handled: Record<string, () => void> = {
      ArrowDown: () => move(clampedActive + 1),
      ArrowUp: () => move(clampedActive - 1),
      PageDown: () => move(clampedActive + page),
      PageUp: () => move(clampedActive - page),
      Home: () => move(0),
      End: () => move(rows.length - 1),
      Enter: () => rows[clampedActive] && onOpen(rows[clampedActive].id),
      " ": () => rows[clampedActive] && onOpen(rows[clampedActive].id),
    };
    const fn = handled[e.key];
    if (!fn) return;
    e.preventDefault();
    fn();
  }

  const visible = rows.slice(win.start, win.end);
  const activeRow = rows[clampedActive];
  const activeInWindow = clampedActive >= win.start && clampedActive < win.end;

  return (
    <div
      ref={scroller}
      role="grid"
      tabIndex={0}
      aria-label="Request logs"
      aria-rowcount={rows.length + (hasMore ? 1 : 0)}
      aria-activedescendant={activeRow && activeInWindow ? `log-row-${activeRow.id}` : undefined}
      onKeyDown={onKeyDown}
      onScroll={(e) => {
        const top = e.currentTarget.scrollTop;
        setScrollTop(top);
        onAwayChange(top > 120);
      }}
      className="relative h-[calc(100dvh-20rem)] min-h-[22rem] overflow-auto rounded-panel border border-line bg-surface"
    >
      {desktop && (
        <div role="row" className={cn("sticky top-0 z-10 grid items-center gap-3 border-b border-line bg-surface px-4 text-xs text-fg-subtle", COLS)} style={{ height: HEADER }}>
          {["Time (UTC)", "Method", "Path", "Status", "Latency", "Key"].map((c) => (
            <div key={c} role="columnheader" className={cn(c === "Latency" && "text-right", c === "Key" && "pl-3")}>
              {c}
            </div>
          ))}
        </div>
      )}

      <div style={{ height: win.total, position: "relative" }}>
        <div style={{ transform: `translateY(${win.offsetTop}px)` }}>
          {visible.map((r, i) => {
            const index = win.start + i;
            const isActive = index === clampedActive;
            const slow = r.latency_ms >= 1000;
            return (
              <div
                key={r.id}
                id={`log-row-${r.id}`}
                role="row"
                aria-rowindex={index + 1}
                aria-selected={r.id === selectedId}
                onClick={() => {
                  setActive(index);
                  onOpen(r.id);
                }}
                style={{ height: rowH }}
                className={cn(
                  "cursor-pointer border-b border-line px-4 text-[13px] transition-colors hover:bg-surface-2/60",
                  fresh.has(r.id) && "row-fresh",
                  r.id === selectedId && "bg-surface-2",
                  isActive && "shadow-[inset_2px_0_0_var(--signal)]",
                  desktop ? cn("grid items-center gap-3", COLS) : "flex flex-col justify-center gap-1",
                )}
              >
                {desktop ? (
                  <>
                    <div role="gridcell" className="font-mono text-xs text-fg-muted" title={fullTime(r.created_at)}>
                      {clockTime(r.created_at)}
                    </div>
                    <div role="gridcell" className={cn("font-mono text-xs font-medium", methodColor[r.method])}>
                      {r.method}
                    </div>
                    <div role="gridcell" className="truncate font-mono text-xs" title={r.path}>
                      {r.path}
                    </div>
                    <div role="gridcell">
                      <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                    </div>
                    <div role="gridcell" className={cn("text-right font-mono text-xs tabular-nums", slow ? "text-warn" : "text-fg-muted")}>
                      {r.latency_ms.toLocaleString("en-US")} ms
                    </div>
                    <div role="gridcell" className="truncate pl-3 text-fg-muted">
                      {keyName(r.api_key_id)}
                    </div>
                  </>
                ) : (
                  <>
                    <div role="gridcell" className="flex items-center gap-2">
                      <span className={cn("font-mono text-xs font-medium", methodColor[r.method])}>{r.method}</span>
                      <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                      <span className={cn("ml-auto font-mono text-xs tabular-nums", slow ? "text-warn" : "text-fg-muted")}>{r.latency_ms.toLocaleString("en-US")} ms</span>
                    </div>
                    <div role="gridcell" className="truncate font-mono text-xs">
                      {r.path}
                    </div>
                    <div role="gridcell" className="truncate text-xs text-fg-subtle">
                      {clockTime(r.created_at)} · {keyName(r.api_key_id)}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {(loadingMore || (!hasMore && rows.length > 0)) && (
        <div className="flex items-center justify-center gap-2 py-4 text-[13px] text-fg-subtle" role="status">
          {loadingMore ? (
            <>
              <SpinnerIcon /> Loading older requests
            </>
          ) : (
            "That is everything in this window."
          )}
        </div>
      )}
    </div>
  );
}
