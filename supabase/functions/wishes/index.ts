// The board of wishes. GET gives the board, the same for everyone, and POST keeps one heart or takes it back. It never
// gives a note, and it isn't told who asks.
import postgres from "npm:postgres@3.4.7";
import { heart } from "./heart.ts";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL") ?? "", {
  max: 1,
  idle_timeout: 10,
  connect_timeout: 10,
  prepare: false,
});
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "GET, POST",
  "Access-Control-Max-Age": "86400",
};
const say = (status: number, said: string) => Response.json({ said }, { status, headers });

/** The last board, so that many who look at once ask the database once. */
let last: { at: number; board: unknown } | undefined;
const AGE = 60_000;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  try {
    if (req.method === "GET") {
      if (!last || Date.now() - last.at > AGE) {
        const [row] = await sql`select brainy_private.wish_board() as board`;
        last = { at: Date.now(), board: row?.board ?? [] };
      }
      return Response.json(last.board, { headers: { ...headers, "Cache-Control": "public, max-age=300" } });
    }
    if (req.method !== "POST") return say(405, "no");
    const text = await req.text();
    let sent: unknown;
    try {
      sent = text.length < 300 ? JSON.parse(text) : undefined;
    } catch {
      return say(400, "no");
    }
    const it = heart(sent);
    if (!it) return say(400, "no");
    const [row] = await sql`select brainy_private.heart(${it.wish}, ${it.sender}::uuid, ${it.wants}) as said`;
    return row?.said === "kept" ? say(200, "kept") : row?.said === "no" ? say(404, "no") : say(429, "later");
  } catch (e) {
    console.error("wishes:", (e as { code?: string }).code ?? "unknown");
    return say(503, "later");
  }
});
