"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signIn, signInDemo, signUp } from "@/app/(auth)/actions";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { AuthState } from "@/lib/auth/schemas";
import { PasswordInput } from "./password-input";
import { SubmitButton } from "./submit-button";

const initial: AuthState = {};

export function AuthForm({ mode, next }: { mode: "sign-in" | "sign-up"; next?: string }) {
  const [state, action] = useActionState(mode === "sign-in" ? signIn : signUp, initial);
  const [demoState, demoAction] = useActionState(signInDemo, initial);
  const signingIn = mode === "sign-in";
  // On the sign-in form, a build that carries a demo account opens with it filled in. Nothing is signed in until the button is pressed.
  const demoEmail = signingIn ? process.env.NEXT_PUBLIC_DEMO_EMAIL : undefined;
  const demoPassword = signingIn ? process.env.NEXT_PUBLIC_DEMO_PASSWORD : undefined;
  const filled = Boolean(demoEmail && demoPassword);
  const [email, setEmail] = useState(demoEmail && demoPassword ? demoEmail : "");
  const [password, setPassword] = useState(demoPassword && demoEmail ? demoPassword : "");

  if (state.sentTo) {
    return (
      <div role="status" className="rounded-panel border border-line-strong bg-surface p-5">
        <p className="font-medium">Check your inbox</p>
        <p className="mt-1.5 text-sm text-fg-muted">
          We sent a confirmation link to <span className="font-mono text-fg">{state.sentTo}</span>. It opens Conduit signed in.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <form action={action} className="grid gap-4" noValidate>
        {filled && email === demoEmail && password === demoPassword && (
          <p className="rounded-panel border border-line-strong bg-surface px-3.5 py-3 text-[13px] leading-relaxed text-fg-muted">
            <span className="font-medium text-fg">Demo account filled in.</span> Press Sign in to explore three workspaces of sample traffic, or use your own account instead.
          </p>
        )}
        {next && <input type="hidden" name="next" value={next} />}
        <Field id="email" label="Email" error={state.errors?.email}>
          <Input
            id="email"
            name="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@company.com"
            invalid={Boolean(state.errors?.email)}
            aria-describedby={state.errors?.email ? "email-error" : undefined}
            required
          />
        </Field>
        <Field
          id="password"
          label="Password"
          error={state.errors?.password}
          hint={signingIn ? undefined : "At least 10 characters, with a letter and a number."}
        >
          <PasswordInput
            id="password"
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={signingIn ? "current-password" : "new-password"}
            invalid={Boolean(state.errors?.password)}
            aria-describedby={state.errors?.password ? "password-error" : signingIn ? undefined : "password-hint"}
            required
          />
        </Field>

        {state.message && (
          <p role="alert" className="rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger">
            {state.message}
          </p>
        )}

        <SubmitButton variant="primary" size="lg">
          {signingIn ? "Sign in" : "Create account"}
        </SubmitButton>
      </form>

      <div className="flex items-center gap-3 text-xs text-fg-subtle" aria-hidden>
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>

      <form action={demoAction} className="grid gap-2">
        <SubmitButton variant="secondary" size="lg">
          Explore with the demo workspace
        </SubmitButton>
        {demoState.message && (
          <p role="alert" className="text-[13px] text-danger">
            {demoState.message}
          </p>
        )}
      </form>

      <p className="text-sm text-fg-muted">
        {signingIn ? "New to Conduit? " : "Already have an account? "}
        <Link
          href={signingIn ? "/sign-up" : "/sign-in"}
          className="text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg"
        >
          {signingIn ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </div>
  );
}
