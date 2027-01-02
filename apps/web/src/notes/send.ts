import type { Note } from "../../../../supabase/functions/notes/check";

/** Notes that wait on this device for the net, and the number that the box alone knows this device by. */
export const WAIT = "brainy.notes.wait";
const ME = "brainy.notes.me";
/** The numbers of the notes that have gone. Only this device knows them, and by them it can see later that a wish of its own was built. */
export const SENT = "brainy.notes.sent";
const DAYS = 30;
const MOST = 10;
interface Waiting {
  at: number;
  note: Note;
}

const uuid = () => {
  // crypto.randomUUID is only where the address is a safe one, and a test may run without.
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x40;
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
  const hex = [...b].map((n) => n.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
};
export function me() {
  const mine = localStorage.getItem(ME) ?? uuid();
  localStorage.setItem(ME, mine);
  return mine;
}
function waiting(): Waiting[] {
  try {
    const all = JSON.parse(localStorage.getItem(WAIT) ?? "[]") as Waiting[];
    return all.filter((w) => w.at > Date.now() - DAYS * 86_400_000).slice(-MOST);
  } catch {
    return [];
  }
}
export interface Sent {
  id: string;
  kind: string;
}
export function sent(): Sent[] {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(SENT) ?? "[]");
    return Array.isArray(all)
      ? all.filter((n) => typeof n?.id === "string" && typeof n.kind === "string")
      : [];
  } catch {
    return [];
  }
}
function remember({ id, kind }: Note) {
  try {
    localStorage.setItem(SENT, JSON.stringify([...sent(), { id, kind }].slice(-50)));
  } catch {
    // No room here. The note has gone all the same.
  }
}
function hold(all: Waiting[]) {
  if (!all.length) return localStorage.removeItem(WAIT);
  try {
    localStorage.setItem(WAIT, JSON.stringify(all));
  } catch {
    // No room here. The words matter more than the pictures.
    const light = all.map((w) => ({ ...w, note: { ...w.note, picture: undefined } }));
    localStorage.setItem(WAIT, JSON.stringify(light));
  }
}

/** "no": the box doesn't take this one, now or ever. "later": it can't take any now. */
async function post(note: Note): Promise<"gone" | "no" | "later"> {
  try {
    const { status } = await fetch(import.meta.env.VITE_NOTES_URL as string, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(note),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(20_000),
    });
    if (status === 200) remember(note);
    return status === 200 ? "gone" : status === 400 || status === 413 ? "no" : "later";
  } catch {
    return "later";
  }
}

let going: Promise<void> | undefined;
/**
 * Sends what waits, one after another, and stops when the box can't be reached. A note that was refused is kept as well, and
 * nobody is told that it has gone: the fault may be ours, and then it goes after it was mended. It doesn't hold up the others.
 */
export function sendWaiting(): Promise<void> {
  going ??= (async () => {
    for (const { note } of waiting()) {
      const answer = await post(note);
      if (answer === "later") break;
      if (answer === "gone") hold(waiting().filter((w) => w.note.id !== note.id));
    }
    // What is over its time goes too.
    hold(waiting());
  })()
    .catch(() => {})
    .finally(() => {
      going = undefined;
    });
  return going;
}

/** Keeps a note here and sends it. Says whether it has gone, and doesn't make anyone wait long for the answer. */
export async function send(note: Omit<Note, "id" | "sender" | "source">, patience = 5000): Promise<boolean> {
  const id = uuid();
  hold([...waiting(), { at: Date.now(), note: { ...note, id, source: "app", sender: me() } }]);
  const here = () => waiting().some((w) => w.note.id === id);
  await Promise.race([
    (async () => {
      // Someone may be sending already, and has not seen this one.
      await going;
      if (here()) await sendWaiting();
    })(),
    new Promise((done) => setTimeout(done, patience)),
  ]);
  return !here();
}
