"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { fieldErrors, safeNext, signInSchema, signUpSchema, submittedEmail, type AuthState } from "@/lib/auth/schemas";
import { createClient } from "@/lib/supabase/server";

export async function signIn(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error), email: submittedEmail(formData) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  // One message for wrong email and wrong password: do not reveal which accounts exist.
  if (error) return { message: "That email and password do not match.", email: parsed.data.email };

  redirect(safeNext(formData.get("next")));
}

export async function signUp(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error), email: submittedEmail(formData) };

  const origin = (await headers()).get("origin") ?? "http://localhost:3000";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) return { message: error.message, email: parsed.data.email };

  // With "Confirm email" on there is no session yet: tell the user to check their inbox.
  if (!data.session) return { sentTo: parsed.data.email };
  redirect("/overview");
}

export async function signInDemo(): Promise<AuthState> {
  const email = process.env.DEMO_EMAIL;
  const password = process.env.DEMO_PASSWORD;
  if (!email || !password) return { message: "The demo account is not configured." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { message: "The demo account is unavailable right now." };
  redirect("/overview");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/sign-in");
}
