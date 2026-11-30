"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { SpinnerIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { endpointSchema, type EndpointInput } from "@/lib/webhooks/schema";
import type { WebhookEndpoint } from "@/lib/supabase/types";
import { EventsPicker } from "./events-picker";
import { useCreateEndpoint, useEditEndpoint } from "./use-webhooks";

function Form({ workspaceId, editing, onClose, onCreated }: { workspaceId: string; editing?: WebhookEndpoint; onClose: () => void; onCreated: (r: { endpoint: WebhookEndpoint; secret: string }) => void }) {
  const create = useCreateEndpoint(workspaceId);
  const edit = useEditEndpoint(workspaceId);
  const mutation = editing ? edit : create;
  const { register, control, handleSubmit, setValue, formState: { errors } } = useForm<EndpointInput>({
    resolver: zodResolver(endpointSchema),
    defaultValues: { url: editing?.url ?? "", description: editing?.description ?? "", events: editing?.events ?? [] },
  });

  const submit = handleSubmit((values) => {
    if (editing) edit.mutate({ id: editing.id, input: values }, { onSuccess: onClose });
    else create.mutate(values, { onSuccess: onCreated });
  });

  return (
    <form onSubmit={submit} noValidate className="grid gap-5 p-5">
      <div>
        <h2 className="text-lg font-medium tracking-[-0.02em]">{editing ? "Edit endpoint" : "Add endpoint"}</h2>
        <p className="mt-1 text-sm text-fg-muted">Conduit sends a signed POST to this URL when a subscribed event happens.</p>
      </div>

      <Field id="wh-url" label="Endpoint URL" error={errors.url?.message} hint="Must be https and reachable from the public internet.">
        <Input id="wh-url" autoFocus autoComplete="off" inputMode="url" placeholder="https://example.com/webhooks/conduit" invalid={Boolean(errors.url)} aria-describedby={errors.url ? "wh-url-error" : "wh-url-hint"} {...register("url")} />
      </Field>
      <div className="-mt-3 text-[13px] text-fg-subtle">
        No receiver yet?{" "}
        <button type="button" className="text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg" onClick={() => setValue("url", `${window.location.origin}/api/demo-receiver`, { shouldValidate: true })}>
          Use the built-in demo receiver
        </button>
      </div>

      <Field id="wh-desc" label="Description" error={errors.description?.message} hint="Optional. What this endpoint is for.">
        <Input id="wh-desc" autoComplete="off" placeholder="Order fulfilment" invalid={Boolean(errors.description)} {...register("description")} />
      </Field>

      <Controller control={control} name="events" render={({ field }) => <EventsPicker value={field.value} onChange={field.onChange} error={errors.events?.message} />} />

      {mutation.error && (
        <p role="alert" className="rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger">
          {mutation.error.message}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={mutation.isPending}>
          {mutation.isPending && <SpinnerIcon />}
          {editing ? "Save changes" : "Add endpoint"}
        </Button>
      </div>
    </form>
  );
}

export function EndpointDialog({ open, workspaceId, editing, onClose, onCreated }: { open: boolean; workspaceId: string; editing?: WebhookEndpoint; onClose: () => void; onCreated: (r: { endpoint: WebhookEndpoint; secret: string }) => void }) {
  return (
    <Modal open={open} onClose={onClose} label={editing ? "Edit endpoint" : "Add endpoint"} className="max-h-[calc(100dvh-8vh-1rem)] overflow-y-auto">
      <Form key={editing?.id ?? "new"} workspaceId={workspaceId} editing={editing} onClose={onClose} onCreated={onCreated} />
    </Modal>
  );
}
