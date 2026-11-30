"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { SpinnerIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { createKeySchema, EXPIRY_OPTIONS, type CreateKeyInput } from "@/lib/keys/schema";
import type { ApiKey } from "@/lib/supabase/types";
import { ScopePicker } from "./scope-picker";
import { useCreateKey } from "./use-keys";

function Form({ workspaceId, onClose, onCreated }: { workspaceId: string; onClose: () => void; onCreated: (r: { key: ApiKey; secret: string }) => void }) {
  const create = useCreateKey(workspaceId);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateKeyInput>({
    resolver: zodResolver(createKeySchema),
    defaultValues: { name: "", environment: "live", scopes: [], expiry: "never" },
  });

  return (
    <form onSubmit={handleSubmit((v) => create.mutate(v, { onSuccess: onCreated }))} noValidate className="grid gap-5 p-5">
      <div>
        <h2 className="text-lg font-medium tracking-[-0.02em]">Create API key</h2>
        <p className="mt-1 text-sm text-fg-muted">You will see the secret once, right after you create it.</p>
      </div>

      <Field id="key-name" label="Name" error={errors.name?.message} hint="Where it is used, like “Checkout service”.">
        <Input id="key-name" autoFocus autoComplete="off" placeholder="Production backend" invalid={Boolean(errors.name)} aria-describedby={errors.name ? "key-name-error" : "key-name-hint"} {...register("name")} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <span id="env-label" className="text-[13px] font-medium">
            Environment
          </span>
          <Controller
            control={control}
            name="environment"
            render={({ field }) => (
              <Segmented label="Environment" value={field.value} onChange={field.onChange} options={[{ value: "live", label: "Live" }, { value: "test", label: "Test" }]} />
            )}
          />
        </div>
        <Field id="key-expiry" label="Expires">
          <select id="key-expiry" className="h-9 rounded-control border border-line-strong bg-surface px-3 text-sm" {...register("expiry")}>
            {EXPIRY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Controller control={control} name="scopes" render={({ field }) => <ScopePicker value={field.value} onChange={field.onChange} error={errors.scopes?.message} />} />

      {create.error && (
        <p role="alert" className="rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger">
          {create.error.message}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={create.isPending}>
          {create.isPending && <SpinnerIcon />}
          Create key
        </Button>
      </div>
    </form>
  );
}

export function CreateKeyDialog({ open, workspaceId, onClose, onCreated }: { open: boolean; workspaceId: string; onClose: () => void; onCreated: (r: { key: ApiKey; secret: string }) => void }) {
  return (
    <Modal open={open} onClose={onClose} label="Create API key" className="max-h-[calc(100dvh-8vh-1rem)] overflow-y-auto">
      <Form workspaceId={workspaceId} onClose={onClose} onCreated={onCreated} />
    </Modal>
  );
}
