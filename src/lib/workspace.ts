import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { createClient, getUser } from "@/lib/supabase/server";
import type { WorkspaceSummary } from "./workspace-types";

export const WORKSPACE_COOKIE = "conduit-ws";

/** One round of queries per request, shared by the layout and the page via React cache. */
export const getWorkspaceContext = cache(async () => {
  const user = await getUser();
  if (!user) return null;

  const supabase = await createClient();
  const [ws, members] = await Promise.all([
    supabase.from("workspaces").select("id, slug, name, plan").order("created_at"),
    supabase.from("workspace_members").select("workspace_id, role").eq("user_id", user.id),
  ]);
  if (ws.error) throw new Error(ws.error.message);
  if (members.error) throw new Error(members.error.message);

  const roles = new Map(members.data.map((m) => [m.workspace_id, m.role]));
  const workspaces: WorkspaceSummary[] = ws.data.map((w) => ({ ...w, role: roles.get(w.id) ?? "viewer" }));

  // The cookie is only a preference: it must name a workspace RLS actually lets this user see.
  const saved = (await cookies()).get(WORKSPACE_COOKIE)?.value;
  const active = workspaces.find((w) => w.id === saved) ?? workspaces[0] ?? null;
  return { user, workspaces, active };
});
