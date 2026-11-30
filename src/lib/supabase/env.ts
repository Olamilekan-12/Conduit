import { z } from "zod";

// Read each variable literally: Next only inlines NEXT_PUBLIC_* when accessed by exact name.
const schema = z.object({
  url: z.url(),
  publishableKey: z.string().min(20),
});

export const supabaseEnv = schema.parse({
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});
