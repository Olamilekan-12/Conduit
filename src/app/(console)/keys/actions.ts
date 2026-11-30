"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { generateKey } from "@/lib/keys/generate";
import { createKeySchema, expiryToDate } from "@/lib/keys/schema";
import { keyStatus } from "@/lib/keys/status";
import { fail, type Result } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";
import { API_KEY_COLUMNS, type ApiKey } from "@/lib/supabase/types";

const id = z.uuid();

/** The only place a plaintext secret exists. It is returned to the caller once and never persisted. */
export async function createKeyAction(workspaceId: string, input: unknown): Promise<Result<{ key: ApiKey; secret: string }>> {
  const ws = id.safeParse(workspaceId);
  const parsed = createKeySchema.safeParse(input);
  if (!ws.success) return { ok: false, error: "Unknown workspace." };
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const { secret, prefix, hash } = generateKey(parsed.data.environment);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("api_keys")
    .insert({
      workspace_id: ws.data,
      name: parsed.data.name,
      environment: parsed.data.environment,
      scopes: parsed.data.scopes,
      expires_at: expiryToDate(parsed.data.expiry),
      prefix,
      key_hash: hash,
    })
    .select(API_KEY_COLUMNS)
    .single();
  if (error) return fail(error);

  revalidatePath("/keys");
  return { ok: true, data: { key: data as ApiKey, secret } };
}

export async function revokeKeyAction(keyId: string): Promise<Result<ApiKey>> {
  if (!id.safeParse(keyId).success) return { ok: false, error: "Unknown key." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("api_keys")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", keyId)
    .is("revoked_at", null)
    .select(API_KEY_COLUMNS);
  if (error) return fail(error);
  // RLS hides rows you may not touch, so "0 rows" means missing, already revoked, or not yours.
  if (!data?.length) return { ok: false, error: "That key was already revoked or no longer exists." };

  revalidatePath("/keys");
  return { ok: true, data: data[0] as ApiKey };
}

/** New key first, then revoke the old one: a failure can leave two live keys, never zero. */
export async function rotateKeyAction(keyId: string): Promise<Result<{ key: ApiKey; secret: string; revoked: ApiKey | null }>> {
  if (!id.safeParse(keyId).success) return { ok: false, error: "Unknown key." };
  const supabase = await createClient();

  const { data: old, error: readError } = await supabase.from("api_keys").select(API_KEY_COLUMNS).eq("id", keyId).maybeSingle();
  if (readError) return fail(readError);
  if (!old) return { ok: false, error: "That key no longer exists." };
  const status = keyStatus(old as ApiKey);
  if (status === "revoked" || status === "expired") return { ok: false, error: "Only active keys can be rotated." };

  const { secret, prefix, hash } = generateKey(old.environment);
  const { data: created, error } = await supabase
    .from("api_keys")
    .insert({
      workspace_id: old.workspace_id,
      name: old.name,
      environment: old.environment,
      scopes: old.scopes,
      expires_at: old.expires_at,
      prefix,
      key_hash: hash,
    })
    .select(API_KEY_COLUMNS)
    .single();
  if (error) return fail(error);

  const { data: revoked } = await supabase
    .from("api_keys")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", keyId)
    .is("revoked_at", null)
    .select(API_KEY_COLUMNS);

  revalidatePath("/keys");
  return { ok: true, data: { key: created as ApiKey, secret, revoked: (revoked?.[0] as ApiKey) ?? null } };
}
