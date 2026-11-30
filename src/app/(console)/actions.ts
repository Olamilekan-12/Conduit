"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { slugify } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Result } from "@/lib/result";
import { WORKSPACE_COOKIE } from "@/lib/workspace";



async function remember(id: string) {
  (await cookies()).set(WORKSPACE_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
}

export async function setActiveWorkspace(id: string): Promise<Result<null>> {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { ok: false, error: "Unknown workspace." };
  await remember(parsed.data);
  revalidatePath("/", "layout");
  return { ok: true, data: null };
}

const nameSchema = z.string().trim().min(2, "Use at least 2 characters").max(60, "Keep it under 60 characters");

export async function createWorkspaceAction(_: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const name = nameSchema.safeParse(formData.get("name"));
  if (!name.success) return { error: name.error.issues[0].message };

  const supabase = await createClient();
  // Slug collisions are possible, so retry a few times with a random suffix.
  for (let attempt = 0; attempt < 4; attempt++) {
    const suffix = attempt === 0 ? "" : `-${Math.random().toString(36).slice(2, 6)}`;
    const base = slugify(name.data) || "workspace";
    const { data, error } = await supabase.rpc("create_workspace", { p_name: name.data, p_slug: `${base}${suffix}` });
    if (!error && data) {
      await remember(data.id);
      revalidatePath("/", "layout");
      return {};
    }
    if (error?.code !== "23505") return { error: "Could not create the workspace. Try again." };
  }
  return { error: "That name is taken. Try another." };
}
