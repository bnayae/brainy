import type { Tone } from "@brainy/ui/stone";
import { type Sent, sent } from "../notes/send";
import { bringBoard, type Wish } from "./board";
import { he, lines } from "./words";

// The badges. Each is a paving stone with a drawing, and is found as a surprise after one helped. They are kept on this
// device alone, and nobody is told how many there are or which are missing. There is none for how much one wrote.

export interface Held {
  /** "first", "fixed", or "wish-3". */
  id: string;
  name: string;
  tone: Tone;
  drawing: string;
}
const KEY = "brainy.stones";
export function stones(): Held[] {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(all)
      ? all.filter(
          (s) => typeof s?.id === "string" && typeof s.name === "string" && typeof s.drawing === "string",
        )
      : [];
  } catch {
    return [];
  }
}

/** The mark that a note leaves on the wish it became a part of. It says nothing to whoever doesn't have the number. */
export async function markOf(id: string): Promise<string> {
  const all = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id)));
  return [...all.slice(0, 8)].map((n) => n.toString(16).padStart(2, "0")).join("");
}

/** What one helped with and has no stone for yet, in the order it came. */
export async function earned(notes: Sent[], board: Wish[], held: Held[]): Promise<Held[]> {
  const mine = new Set(await Promise.all(notes.map((n) => markOf(n.id))));
  const out: Held[] = [];
  if (notes.some((n) => n.kind === "idea"))
    out.push({ id: "first", name: he.stones.first, tone: "sand", drawing: lines.bulb });
  const built = board.filter((w) => w.state === "built" && w.marks?.some((m) => mine.has(m)));
  if (built.some((w) => w.kind === "broken"))
    out.push({ id: "fixed", name: he.stones.fixed, tone: "slate", drawing: lines.lens });
  for (const w of built)
    if (w.kind === "idea")
      out.push({ id: `wish-${w.id}`, name: w.title, tone: "clay", drawing: w.drawing ?? lines.bulb });
  return out.filter((s) => !held.some((h) => h.id === s.id));
}

/** Looks whether there is a new one, and takes it. One at a time, so that each is seen. */
export async function findStone(): Promise<Held | undefined> {
  const notes = sent();
  if (!notes.length || !globalThis.crypto?.subtle) return;
  const held = stones();
  const [next] = await earned(notes, await bringBoard(6 * 3_600_000), held);
  if (!next) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([...held, next]));
  } catch {
    // Nothing can be kept here, so it would be found again each time.
    return;
  }
  return next;
}
