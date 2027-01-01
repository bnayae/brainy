/** Where somebody is on the way up in one street. It belongs to the player, and never to a school class. */
export interface Rung {
  /** The level, from 0. */
  at: number;
  /** How many in a row went well there. */
  run: number;
}
export const ground: Rung = { at: 0, run: 0 };
/** So many in a row without a mistake or a hint lead on. */
const UP = 2;
/** So many mistakes in one task lead back to what is easier. Nothing is taken away, and nobody is told. */
const DOWN = 3;

/** After one task is solved. `missed`: how many times it didn't work out. `hints`: how many were opened. */
export function climb({ at, run }: Rung, missed: number, hints: number, top: number): Rung {
  if (missed >= DOWN) return { at: Math.max(0, at - 1), run: 0 };
  if (missed || hints) return { at, run: 0 };
  return run + 1 < UP ? { at, run: run + 1 } : { at: Math.min(top, at + 1), run: 0 };
}

/** Reads what was kept, whatever is there. */
export function rungOf(value: unknown, top: number): Rung {
  const v = (typeof value === "object" && value ? value : {}) as Partial<Rung>;
  const whole = (n: unknown, max: number) =>
    Number.isInteger(n) ? Math.min(max, Math.max(0, n as number)) : 0;
  return { at: whole(v.at, top), run: whole(v.run, UP - 1) };
}

/** The next task of a level: one that wasn't there lately, as long as there is one. */
export function pick<Item extends { id: string; level: number }>(
  all: readonly Item[],
  level: number,
  lately: readonly string[],
  random: () => number,
): Item {
  const here = all.filter((t) => t.level === level);
  const fresh = here.filter((t) => !lately.includes(t.id));
  const from = fresh.length ? fresh : here.filter((t) => t.id !== lately.at(-1));
  const some = from.length ? from : here;
  const one = some[Math.floor(random() * some.length)] ?? all[0];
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
