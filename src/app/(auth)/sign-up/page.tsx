import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <>
      <h1 className="text-3xl font-medium tracking-[-0.035em]">Create your account</h1>
      <p className="mb-7 mt-2 text-fg-muted">Your first workspace is ready in a minute.</p>
      <AuthForm mode="sign-up" />
    </>
  );
}
