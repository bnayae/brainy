import { language } from "@brainy/language";
import { useEffect, useState } from "react";
import { me } from "../notes/send";

/** A wish as everyone sees it, in words of our own (supabase/migrations, wish_board). */
export interface Wish {
  id: number;
  title: string;
  more?: string;
  drawing?: string;
  kind: "idea" | "broken";
  state: "noted" | "building" | "next" | "built";
  /** Told only when there are enough of them to say something. */
  hearts?: number;
  /** The hearts of the last six weeks, this week last. */
  weeks?: number[];
  /** Short marks of the notes it came from. Only the device that wrote one can know it. */
  marks?: string[];
}
const KEPT = "brainy.wishes.board";
const MINE = "brainy.wishes.hearts";
const TODO = "brainy.wishes.todo";
const url = () => import.meta.env.VITE_WISHES_URL;
/** Some device allows nothing to be kept. Everything goes on without. */
function read<T>(key: string, none: T, fits: (it: unknown) => boolean): T {
  try {
    const it: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    return fits(it) ? (it as T) : none;
  } catch {
    return none;
  }
}
function write(key: string, it: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(it));
  } catch {
    // No room here.
  }
}
const isMap = (it: unknown): it is Record<string, unknown> =>
  typeof it === "object" && !!it && !Array.isArray(it);
const isNumbers = (it: unknown): it is number[] =>
  Array.isArray(it) && it.every((n) => Number.isSafeInteger(n) && n >= 0);

const LINE = /^[MmLlHhVvCcSsAaZz0-9 .,-]{5,400}$/;
/** The words of a wish come from the board itself, in Hebrew. Who plays in another language sees only what they can read. */
const reads = (words: string) => language === "he" || !/[\u0590-\u05ff]/.test(words);
/** Only what a wish is. Whatever else came is left out. */
export function wishesIn(sent: unknown): Wish[] {
  if (!Array.isArray(sent)) return [];
  return sent.slice(0, 60).flatMap((w): Wish[] => {
    if (!isMap(w) || !Number.isSafeInteger(w.id) || typeof w.title !== "string" || !w.title) return [];
    if (!reads(`${w.title}${w.more ?? ""}`)) return [];
    const state = (["noted", "building", "next", "built"] as const).find((s) => s === w.state);
    if (!state) return [];
    return [
      {
        id: w.id as number,
        title: w.title.slice(0, 32),
        kind: w.kind === "broken" ? "broken" : "idea",
        state,
        ...(typeof w.more === "string" && { more: w.more.slice(0, 120) }),
        ...(typeof w.drawing === "string" && LINE.test(w.drawing) && { drawing: w.drawing }),
        ...(isNumbers([w.hearts]) && { hearts: w.hearts as number }),
        ...(isNumbers(w.weeks) && w.weeks.length > 2 && { weeks: w.weeks.slice(-6) }),
        ...(Array.isArray(w.marks) && { marks: w.marks.filter((m) => typeof m === "string").slice(0, 500) }),
      },
    ];
  });
}

/** The last board that came, and the hearts of this device that were counted in it. */
interface Kept {
  at: number;
  board: Wish[];
  had: number[];
}
export function keptBoard(): Kept {
  const it = read<Record<string, unknown>>(KEPT, {}, isMap);
  return {
    at: typeof it.at === "number" ? it.at : 0,
    board: wishesIn(it.board),
    had: isNumbers(it.had) ? it.had : [],
  };
}
const ask = (init?: RequestInit) =>
  fetch(url() as string, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(20_000),
    ...init,
  });
/** The board, from the net when it is time for a new one. Without the net the last one stays. */
export async function bringBoard(age = 5 * 60_000): Promise<Wish[]> {
  const kept = keptBoard();
  if (!url() || Math.abs(Date.now() - kept.at) < age) return kept.board;
  try {
    await sendHearts();
    const answer = await ask();
    if (!answer.ok) return kept.board;
    const board = wishesIn(await answer.json());
    // A heart that couldn't be told yet isn't in the numbers.
    const late = todo();
    const had = [
      ...myHearts().filter((id) => !(id in late)),
      ...Object.keys(late)
        .filter((id) => !late[id])
        .map(Number),
    ];
    write(KEPT, { at: Date.now(), board, had } satisfies Kept);
    return board;
  } catch {
    return kept.board;
  }
}

export const myHearts = () => read<number[]>(MINE, [], isNumbers);
/** What this device still has to tell: a heart given, or one taken back. */
const todo = () => read<Record<string, boolean>>(TODO, {}, isMap);
export function giveHeart(id: number, wants: boolean) {
  const rest = myHearts().filter((n) => n !== id);
  write(MINE, wants ? [...rest, id] : rest);
  write(TODO, { ...todo(), [id]: wants });
  void sendHearts();
}
/** How many hearts there are, with mine as it is now. */
export function heartsOf({ id, hearts }: Wish, had: number[], mine: number[]): number | undefined {
  if (hearts === undefined) return;
  return hearts + (mine.includes(id) ? 1 : 0) - (had.includes(id) ? 1 : 0);
}

let going: Promise<void> | undefined;
export function sendHearts(): Promise<void> {
  going ??= (async () => {
    for (let [next] = Object.entries(todo()); next; [next] = Object.entries(todo())) {
      const [id, wants] = next;
      const { status } = await ask({
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wish: Number(id), sender: me(), wants }),
      });
      // It is there, or there is no such wish any more. Anything else waits for another time.
      if (status !== 200 && status !== 404 && status !== 400) break;
      const now = todo();
      if (now[id] === wants) delete now[id];
      write(TODO, now);
    }
  })()
    .catch(() => {})
    .finally(() => {
      going = undefined;
    });
  return going;
}

/** The board on the screen: at once the last one, and then a new one. */
export function useBoard() {
  const [board, setBoard] = useState(() => keptBoard().board);
  const [mine, setMine] = useState(myHearts);
  useEffect(() => {
    let here = true;
    void bringBoard().then((b) => here && setBoard(b));
    return () => {
      here = false;
    };
  }, []);
  const { had } = keptBoard();
  return {
    board,
    mine,
    hearts: (w: Wish) => heartsOf(w, had, mine),
    press(id: number) {
      giveHeart(id, !mine.includes(id));
      setMine(myHearts());
    },
  };
}
