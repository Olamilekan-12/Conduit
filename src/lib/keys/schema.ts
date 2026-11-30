import { z } from "zod";
import { isScope } from "@/config/scopes";

export const EXPIRY_OPTIONS = [
  { value: "never", label: "Never" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "365", label: "1 year" },
] as const;

export const createKeySchema = z.object({
  name: z.string().trim().min(1, "Give the key a name").max(60, "Keep it under 60 characters"),
  environment: z.enum(["live", "test"]),
  scopes: z.array(z.string().refine(isScope, "Unknown scope")).min(1, "Pick at least one scope"),
  expiry: z.enum(["never", "30", "90", "365"]),
});
export type CreateKeyInput = z.infer<typeof createKeySchema>;

export function expiryToDate(expiry: CreateKeyInput["expiry"], now = new Date()): string | null {
  if (expiry === "never") return null;
  return new Date(now.getTime() + Number(expiry) * 864e5).toISOString();
}
