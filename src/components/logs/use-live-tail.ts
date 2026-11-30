"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { RequestLog } from "@/lib/supabase/types";

export type LiveStatus = "off" | "connecting" | "live" | "error";

/**
 * Subscribes to INSERTs on request_logs for one workspace. Realtime applies the table's RLS policy
 * with the user's JWT, so a member only ever receives their own workspace even if the filter were removed.
 */
export function useLiveTail(workspaceId: string, enabled: boolean, onRow: (row: RequestLog) => void): LiveStatus {
  const [status, setStatus] = useState<Exclude<LiveStatus, "off">>("connecting");
  const handler = useRef(onRow);
  useEffect(() => {
    handler.current = onRow;
  });

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let channel: RealtimeChannel | undefined;
    const supabase = createClient();

    (async () => {
      // Without this the socket joins as anonymous, RLS hides every row, and the channel still reports
      // SUBSCRIBED: a silent failure. getSession is fine here: it only supplies a token for Realtime to
      // present, and the server decides what that token may see.
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (data.session) await supabase.realtime.setAuth(data.session.access_token);
      if (cancelled) return;

      channel = supabase
        .channel(`logs:${workspaceId}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "request_logs", filter: `workspace_id=eq.${workspaceId}` }, (payload) => handler.current(payload.new as RequestLog))
        .subscribe((s) => {
          if (s === "SUBSCRIBED") setStatus("live");
          else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") setStatus("error");
        });
    })();

    return () => {
      cancelled = true;
      setStatus("connecting");
      if (channel) void supabase.removeChannel(channel);
    };
  }, [workspaceId, enabled]);

  return enabled ? status : "off";
}
