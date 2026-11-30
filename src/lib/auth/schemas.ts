import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
});

export const signUpSchema = z.object({
  email,
  password: z
    .string()
    .min(10, "Use at least 10 characters")
    .max(72, "Use 72 characters or fewer")
    .refine((v) => /[a-z]/i.test(v) && /\d/.test(v), "Include at least one letter and one number"),
});

export type FieldErrors = Partial<Record<"email" | "password", string>>;
/** `email` is echoed back so React 19's post-action form reset does not wipe it. Passwords never round-trip. */
export type AuthState = { errors?: FieldErrors; message?: string; sentTo?: string; email?: string };

export const submittedEmail = (formData: FormData) => String(formData.get("email") ?? "");

export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if ((key === "email" || key === "password") && !out[key]) out[key] = issue.message;
  }
  return out;
}

/** Only same-origin relative paths. Blocks `//evil.com`, `/\evil.com` and absolute URLs. */
export function safeNext(next: unknown, fallback = "/overview"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
