import { z } from "zod";
import { isEvent } from "@/config/events";
import { validateWebhookUrl } from "./url";

const allowLocal = process.env.NODE_ENV !== "production";

export const endpointSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "Enter the URL that should receive events")
    .superRefine((v, ctx) => {
      const r = validateWebhookUrl(v, { allowLocal });
      if (!r.ok) ctx.addIssue({ code: "custom", message: r.reason });
    }),
  description: z.string().trim().max(120, "Keep it under 120 characters").optional(),
  events: z.array(z.string().refine(isEvent, "Unknown event")).min(1, "Pick at least one event"),
});
export type EndpointInput = z.infer<typeof endpointSchema>;
