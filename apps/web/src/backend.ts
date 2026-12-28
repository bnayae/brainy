import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/** null when brainy runs without a backend: games work, sign-in and rooms are hidden. */
const connect = (url: string, key: string) => createClient(url, key, { db: { schema: "brainy" } });
export type Backend = ReturnType<typeof connect>;
export const backend: Backend | null = url && key ? connect(url, key) : null;

export function need(): Backend {
  if (!backend) throw new Error("No backend is configured");
  return backend;
}

/**
 * The player's id. Someone who never signed in gets an anonymous player with no name, mail or age,
 * and only when it's really needed (a room), not on every visit.
 */
export async function playerId(): Promise<string> {
  const { data } = await need().auth.getSession();
  if (data.session) return data.session.user.id;
  const made = await need().auth.signInAnonymously();
  if (made.error || !made.data.user) throw made.error ?? new Error("No player");
  return made.data.user.id;
}
