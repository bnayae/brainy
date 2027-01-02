// The box for suggestions and complaints, and the only way into brainy_private.notes. It can add a note and nothing else:
// it reads nothing back, and keeps no address of whoever wrote. Anyone may call it, as anyone may write, so every note is
// checked here (check.ts) and counted in the database (add_note).
import postgres from "npm:postgres@3.4.7";
import { check, MOST } from "./check.ts";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL") ?? "", {
  max: 1,
  idle_timeout: 10,
  connect_timeout: 10,
  prepare: false,
});
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST",
  "Access-Control-Max-Age": "86400",
};
const say = (status: number, said: string) => Response.json({ said }, { status, headers });

/** The body, but never more of it than a note may have. */
async function read(req: Request): Promise<string | undefined> {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of req.body ?? []) {
    size += part.length;
    if (size > MOST) return;
    parts.push(part);
  }
  return new TextDecoder().decode(await new Blob(parts as BlobPart[]).arrayBuffer());
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return say(405, "no");
  let sent: unknown;
  try {
    sent = JSON.parse((await read(req)) ?? "");
  } catch {
    return say(400, "no");
  }
  const note = check(sent);
  if (!note) return say(400, "no");
  try {
    const [row] = await sql`select brainy_private.add_note(
      ${note.id}::uuid, ${note.source}, ${note.kind}, ${sql.json(note.about)}, ${note.words ?? null},
      ${note.email ?? null}, ${note.build ?? null}, ${note.sender}::uuid, ${note.type ?? null},
      ${note.body ?? null}::bytea) as said`;
    return row?.said === "kept" ? say(200, "kept") : say(429, "later");
  } catch (e) {
    // Never the note itself: only what kind of fault it was.
    console.error("notes:", (e as { code?: string }).code ?? "unknown");
    return say(503, "later");
  }
});
