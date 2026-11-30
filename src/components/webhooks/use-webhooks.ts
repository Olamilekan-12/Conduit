"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createEndpointAction, deleteEndpointAction, replayDeliveryAction, rotateSecretAction, sendTestEventAction, updateEndpointAction } from "@/app/(console)/webhooks/actions";
import { unwrap } from "@/lib/result";
import { createClient } from "@/lib/supabase/client";
import type { WebhookDelivery, WebhookEndpoint } from "@/lib/supabase/types";
import { WEBHOOK_COLUMNS } from "@/lib/supabase/types";
import type { EndpointInput } from "@/lib/webhooks/schema";
import { toast } from "@/stores/toasts";

export const endpointsKey = (ws: string) => ["webhooks", ws] as const;
export const deliveriesKey = (endpointId: string) => ["deliveries", endpointId] as const;

export function useEndpoints(workspaceId: string, initialData: WebhookEndpoint[]) {
  return useQuery({
    queryKey: endpointsKey(workspaceId),
    initialData,
    queryFn: async () => {
      const { data, error } = await createClient().from("webhook_endpoints").select(WEBHOOK_COLUMNS).eq("workspace_id", workspaceId).order("created_at", { ascending: false }).order("id");
      if (error) throw error;
      return data as WebhookEndpoint[];
    },
  });
}

export function useCreateEndpoint(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: EndpointInput) => unwrap(await createEndpointAction(workspaceId, input)),
    onSuccess: ({ endpoint }) => qc.setQueryData<WebhookEndpoint[]>(endpointsKey(workspaceId), (old = []) => [endpoint, ...old]),
  });
}

export function useEditEndpoint(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: EndpointInput }) => unwrap(await updateEndpointAction(id, input)),
    onSuccess: (updated) => {
      qc.setQueryData<WebhookEndpoint[]>(endpointsKey(workspaceId), (old = []) => old.map((e) => (e.id === updated.id ? updated : e)));
      toast.success("Endpoint updated");
    },
  });
}

/** Optimistic: the switch flips immediately and snaps back with a toast if the server refuses. */
export function useToggleEndpoint(workspaceId: string) {
  const qc = useQueryClient();
  const queryKey = endpointsKey(workspaceId);
  return useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => unwrap(await updateEndpointAction(id, { enabled })),
    onMutate: async ({ id, enabled }) => {
      await qc.cancelQueries({ queryKey });
      const previous = qc.getQueryData<WebhookEndpoint[]>(queryKey);
      qc.setQueryData<WebhookEndpoint[]>(queryKey, (old = []) => old.map((e) => (e.id === id ? { ...e, enabled } : e)));
      return { previous };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(queryKey, ctx.previous);
      toast.error("Could not change the endpoint", e.message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey }),
  });
}

export function useDeleteEndpoint(workspaceId: string) {
  const qc = useQueryClient();
  const queryKey = endpointsKey(workspaceId);
  return useMutation({
    mutationFn: async (id: string) => unwrap(await deleteEndpointAction(id)),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey });
      const previous = qc.getQueryData<WebhookEndpoint[]>(queryKey);
      qc.setQueryData<WebhookEndpoint[]>(queryKey, (old = []) => old.filter((e) => e.id !== id));
      return { previous };
    },
    onError: (e, _id, ctx) => {
      if (ctx?.previous) qc.setQueryData(queryKey, ctx.previous);
      toast.error("Could not delete the endpoint", e.message);
    },
    onSuccess: () => toast.success("Endpoint deleted", "Its delivery history went with it."),
    onSettled: () => qc.invalidateQueries({ queryKey }),
  });
}

export function useRotateSecret(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => ({ id, ...unwrap(await rotateSecretAction(id)) }),
    onSuccess: ({ id, last4 }) => qc.setQueryData<WebhookEndpoint[]>(endpointsKey(workspaceId), (old = []) => old.map((e) => (e.id === id ? { ...e, secret_last4: last4 } : e))),
    onError: (e) => toast.error("Could not roll the secret", e.message),
  });
}

export function useDeliveries(endpointId: string | null) {
  return useQuery({
    queryKey: deliveriesKey(endpointId ?? "none"),
    enabled: endpointId !== null,
    staleTime: 10_000,
    queryFn: async () => {
      const { data, error } = await createClient().from("webhook_deliveries").select("*").eq("endpoint_id", endpointId!).order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data as WebhookDelivery[];
    },
  });
}

/** Both test sends and replays record a delivery, so both put it at the top of the list straight away. */
function useRecordedDelivery(endpointId: string, run: (arg: string) => Promise<WebhookDelivery>, okMessage: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (d) => {
      qc.setQueryData<WebhookDelivery[]>(deliveriesKey(endpointId), (old = []) => [d, ...old]);
      const ok = d.status_code !== null && d.status_code >= 200 && d.status_code < 300;
      if (ok) toast.success(okMessage, `Responded ${d.status_code} in ${d.response_ms} ms.`);
      else toast.error("The endpoint did not accept it", d.error ?? "No response.");
    },
    onError: (e) => toast.error("Could not send", e.message),
  });
}

export const useSendTest = (endpointId: string) => useRecordedDelivery(endpointId, async (id) => unwrap(await sendTestEventAction(id)), "Test event delivered");
export const useReplay = (endpointId: string) => useRecordedDelivery(endpointId, async (id) => unwrap(await replayDeliveryAction(id)), "Delivery replayed");
