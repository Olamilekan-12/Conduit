import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { safeNext } from "@/lib/auth/schemas";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <>
      <h1 className="text-3xl font-medium tracking-[-0.035em]">Sign in</h1>
      <p className="mb-7 mt-2 text-fg-muted">Pick up where your traffic left off.</p>
      {error === "link" && (
        <p role="alert" className="mb-5 rounded-control border border-warn/30 bg-warn/10 px-3 py-2 text-[13px] text-warn">
          That confirmation link expired or was already used. Sign in, or request a new one.
        </p>
      )}
      <AuthForm mode="sign-in" next={next ? safeNext(next) : undefined} />
    </>
  );
}
