"use client";

import { useActionState } from "react";
import { createWorkspaceAction } from "@/app/(console)/actions";
import { SubmitButton } from "@/components/auth/submit-button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** Shown to accounts with no workspace yet, which is every fresh sign-up. */
export function CreateWorkspace() {
  const [state, action] = useActionState(createWorkspaceAction, {});
  return (
    <div className="mx-auto mt-10 max-w-sm sm:mt-20">
      <h1 className="text-2xl font-medium tracking-[-0.03em]">Name your workspace</h1>
      <p className="mb-6 mt-2 text-sm text-fg-muted">
        A workspace holds your keys, logs and webhooks. Most teams use one per product.
      </p>
      <form action={action} className="grid gap-4">
        <Field id="ws-name" label="Workspace name" error={state.error}>
          <Input id="ws-name" name="name" placeholder="Acme Payments" autoComplete="organization" autoFocus invalid={Boolean(state.error)} aria-describedby={state.error ? "ws-name-error" : undefined} required />
        </Field>
        <SubmitButton variant="primary" size="lg">
          Create workspace
        </SubmitButton>
      </form>
    </div>
  );
}
