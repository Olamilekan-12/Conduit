"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createKeyAction, revokeKeyAction, rotateKeyAction } from "@/app/(console)/keys/actions";
import type { CreateKeyInput } from "@/lib/keys/schema";
import { unwrap } from "@/lib/result";
import { createClient } from "@/lib/supabase/client";
import { API_KEY_COLUMNS, type ApiKey } from "@/lib/supabase/types";
import { toast } from "@/stores/toasts";

export const keysKey = (workspaceId: string) => ["keys", workspaceId] as const;

/** Server-rendered rows seed the cache, so first paint has data and later refetches go straight to Supabase under RLS. */
export function useKeys(workspaceId: string, initialData: ApiKey[]) {
  return useQuery({
    queryKey: keysKey(workspaceId),
    initialData,
    queryFn: async () => {
      const { data, error } = await createClient()
        .from("api_keys")
        .select(API_KEY_COLUMNS)
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false })
    .order("id");
      if (error) throw error;
      return data as ApiKey[];
    },
  });
}

export function useCreateKey(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateKeyInput) => unwrap(await createKeyAction(workspaceId, input)),
    onSuccess: ({ key }) => {
      qc.setQueryData<ApiKey[]>(keysKey(workspaceId), (old = []) => [key, ...old]);
      qc.invalidateQueries({ queryKey: keysKey(workspaceId) });
    },
  });
}

/** Optimistic: the row flips to "revoked" instantly and rolls back if the server says no. */
export function useRevokeKey(workspaceId: string) {
  const qc = useQueryClient();
  const queryKey = keysKey(workspaceId);
  return useMutation({
    mutationFn: async (id: string) => unwrap(await revokeKeyAction(id)),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey });
      const previous = qc.getQueryData<ApiKey[]>(queryKey);
      qc.setQueryData<ApiKey[]>(queryKey, (old = []) =>
        old.map((k) => (k.id === id ? { ...k, revoked_at: new Date().toISOString() } : k)),
      );
      return { previous };
    },
    onError: (error, _id, ctx) => {
      if (ctx?.previous) qc.setQueryData(queryKey, ctx.previous);
      toast.error("Could not revoke the key", error.message);
    },
    onSuccess: (key) => toast.success("Key revoked", `${key.name} stopped working immediately.`),
    onSettled: () => qc.invalidateQueries({ queryKey }),
  });
}

export function useRotateKey(workspaceId: string) {
  const qc = useQueryClient();
  const queryKey = keysKey(workspaceId);
  return useMutation({
    mutationFn: async (id: string) => unwrap(await rotateKeyAction(id)),
    onSuccess: ({ key, revoked }) => {
      qc.setQueryData<ApiKey[]>(queryKey, (old = []) => [key, ...old.map((k) => (revoked && k.id === revoked.id ? revoked : k))]);
      if (!revoked) toast.info("Old key is still active", "The new key was created but the old one could not be revoked. Revoke it manually.");
      qc.invalidateQueries({ queryKey });
    },
    onError: (error) => toast.error("Could not rotate the key", error.message),
  });
}
