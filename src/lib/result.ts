export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/** Maps Postgres/PostgREST errors to copy a person can act on, without leaking internals. */
export function fail(error: { code?: string; message?: string }): { ok: false; error: string } {
  if (error.code === "42501") return { ok: false, error: "You don't have permission to do that in this workspace." };
  if (error.code === "23505") return { ok: false, error: "That already exists." };
  if (error.code === "23514") return { ok: false, error: "One of the values was rejected. Check the form and try again." };
  if (error.code === "23503") return { ok: false, error: "That refers to something that no longer exists." };
  return { ok: false, error: "Something went wrong on our side. Try again." };
}

/** Client helper: turn a Result into a thrown Error so TanStack Query treats it as a failure. */
export function unwrap<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(r.error);
  return r.data;
}
