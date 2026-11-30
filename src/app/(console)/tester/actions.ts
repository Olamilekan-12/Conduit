"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, type Result } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import { SAVED_COLUMNS, type SavedRequest } from "@/lib/supabase/types";
import { savedRequestSchema, withoutSecrets } from "@/lib/tester/request";

const id = z.uuid();

export async function saveRequestAction(workspaceId: string, input: unknown): Promise<Result<SavedRequest>> {
  const ws = id.safeParse(workspaceId);
  const parsed = savedRequestSchema.safeParse(input);
  if (!ws.success) return { ok: false, error: "Unknown workspace." };
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  // Whatever the browser sent, credentials never reach the shared library.
  const headers = withoutSecrets(parsed.data.headers);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("saved_requests")
    .insert({ workspace_id: ws.data, name: parsed.data.name, method: parsed.data.method, path: parsed.data.path, headers, body: parsed.data.body || null })
    .select(SAVED_COLUMNS)
    .single();
  if (error) return fail(error);
  revalidatePath("/tester");
  return { ok: true, data: data as SavedRequest };
}

export async function deleteSavedAction(savedId: string): Promise<Result<null>> {
  if (!id.safeParse(savedId).success) return { ok: false, error: "Unknown request." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("saved_requests").delete().eq("id", savedId).select("id");
  if (error) return fail(error);
  if (!data?.length) return { ok: false, error: "That request no longer exists, or you cannot delete it." };
  revalidatePath("/tester");
  return { ok: true, data: null };
}
