/** Where somebody is on the way up in one street. It belongs to the player, and never to a school class. */
export interface Rung {
  /** The level, from 0. */
  at: number;
  /** How many in a row went well there. */
  run: number;
  /** Nothing went wrong there yet, and no hint was opened: who knows it already is soon where there is something to learn. */
  fast?: true;
}
export const ground: Rung = { at: 0, run: 0, fast: true };
/** So many in a row without a mistake or a hint lead on. On the fast way each one does. */
const UP = 2;
/** So many mistakes in one task lead back to what is easier. Nothing is taken away, and nobody is told. */
const DOWN = 3;

/** After one task is solved, and one showed how one knows. The first thing that goes wrong ends the fast way for good. `missed`: how many times it didn't work out. `hints`: how many were opened. `least`: a level that has several things to get to know isn't left before so many of them. */
export function climb({ at, run, fast }: Rung, missed: number, hints: number, top: number, least = 1): Rung {
  if (missed >= DOWN) return { at: Math.max(0, at - 1), run: 0 };
  if (missed || hints) return { at, run: 0 };
  const on = fast && { fast };
  if (run + 1 < Math.max(least, fast ? 1 : UP)) return { at, run: run + 1, ...on };
  return { at: Math.min(top, at + 1), run: 0, ...on };
}

/** Reads what was kept, whatever is there. Who was there before it had a fast way goes on as before. */
export function rungOf(value: unknown, top: number): Rung {
  if (typeof value !== "object" || !value) return ground;
  const v = value as Partial<Rung>;
  const whole = (n: unknown, max: number) =>
    Number.isInteger(n) ? Math.min(max, Math.max(0, n as number)) : 0;
  return { at: whole(v.at, top), run: whole(v.run, UP - 1), ...(v.fast === true && { fast: true as const }) };
}

/** So many of the last ones are remembered on the device, and don't come again as long as there are others. */
export const LATELY = 12;
/** So many of the last answers aren't the answer of the next one. */
const ANSWERS = 2;
/**
 * An exercise that is made is called `kind-numbers=answer` (made/kit.ts), so that what was there lately says everything:
 * the same one doesn't come again, and neither does its answer. What stands in a list may be called anything.
 */
const answerIn = (id: string) => id.split("=")[1] ?? "";
const kindIn = (id: string) => (id.includes("=") ? id.slice(0, id.indexOf("-")) : "");

/** The next task of a level: one that wasn't there lately, as long as there is one. Each kind is as likely as another. */
export function pick<Item extends { id: string; level: number }>(
  all: readonly Item[],
  level: number,
  lately: readonly string[],
  random: () => number,
): Item {
  const here = all.filter((t) => t.level === level);
  const some = <V>(from: readonly V[]) => from[Math.floor(random() * from.length)];
  const old = new Set(lately);
  const fresh = here.filter((t) => !old.has(t.id));
  const answers = new Set(lately.slice(-ANSWERS).map(answerIn).filter(Boolean));
  const other = fresh.filter((t) => !answers.has(answerIn(t.id)));
  // All of them were there: those that were there the longest ago.
  const ago = () =>
    [...here]
      .sort((a, b) => lately.lastIndexOf(a.id) - lately.lastIndexOf(b.id))
      .slice(0, Math.ceil(here.length / 2));
  const from = other.length ? other : fresh.length ? fresh : ago();
  const kinds = [...new Set(from.map((t) => kindIn(t.id)))];
  const kind = kinds.length > 1 ? some(kinds) : kinds[0];
  const one = some(from.filter((t) => kindIn(t.id) === kind)) ?? all[0];
  if (!one) throw new Error("No tasks");
  return one;
}

export const shuffled = <V>(all: readonly V[], random: () => number): V[] => {
  const a = [...all];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j] as V, a[i] as V];
  }
  return a;
};

/** The name of a task wherever else it is heard of: by the station that it stands in, and then by its own name. */
export const named = (station: string, id: string) =>
  id.startsWith(`${station}-`) ? id : `${station}-${id}`;
/** How it goes in a street: each task that is solved there is a round of its own. Who listens is the business of the app. */
export const soFar = (s: { phase: string; missed: number; solved: number; task: { id: string } }) => ({
  wrong: s.missed,
  right: s.solved,
  over: s.phase === "done",
  at: s.task.id,
});
