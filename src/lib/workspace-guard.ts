import "server-only";
import { fail } from "@/lib/result";
import { createClient, getUser } from "@/lib/supabase/server";
import { canManage } from "@/lib/workspace-types";

/**
 * Proves, through the caller's own RLS-bound client, that they own or administer this workspace.
 * Server actions that must use the secret key afterwards (machine-written rows, reading secrets) call
 * this first, so the elevated key is only ever used on behalf of someone who could do it anyway.
 */
export async function requireManager(workspaceId: string) {
  const user = await getUser();
  if (!user) return { ok: false, error: "Sign in again to continue." } as const;
  const supabase = await createClient();
  const { data, error } = await supabase.from("workspace_members").select("role").eq("workspace_id", workspaceId).eq("user_id", user.id).maybeSingle();
  if (error) return fail(error);
  if (!data || !canManage(data.role)) return fail({ code: "42501" });
  return { ok: true, supabase, user } as const;
}
