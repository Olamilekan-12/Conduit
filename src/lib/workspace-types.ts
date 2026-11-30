import type { Role, Workspace } from "@/lib/supabase/types";

export type WorkspaceSummary = Pick<Workspace, "id" | "slug" | "name" | "plan"> & { role: Role };

/** Roles allowed to create, revoke and edit. Mirrors the RLS policies, used only to shape the UI. */
export const canManage = (role: Role | undefined) => role === "owner" || role === "admin";

/** Deterministic hue so each workspace keeps its tile colour. */
export function workspaceHue(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}
