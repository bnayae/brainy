import type { Draught, Shaft } from "./air";
import { oneOf, type Random, seeded, shuffled } from "./chance";
import { type Songs, type Step, songsOf, type Tunnel, tunnels } from "./song";

/** How hard it is: 0 for the first times, and 1 for whoever has come through. */
export type Level = 0 | 1;
/** What the mine is like this time. All of the rounds tell of the same one, so what was heard in one is true in the next. */
export interface Plan extends Draught {
  /** Under which shaft the fire burns first. */
  fire: Shaft;
  /** How many parts one crew needs. */
  each: number;
  step: Step;
  songs: Songs;
  /** Where the air is good, where there is a little gas, and where it hides. */
  at: readonly [good: Tunnel, some: Tunnel, gas: Tunnel];
}
/** What a mine is made from. The same two make the same one. */
export interface Seed {
  seed: number;
  level: Level;
}

/** What the place can show: up to twelve parts of wind, four crews at work, and eight notes over her cage. */
export const MOST = { parts: 12, crews: 4, notes: 8 };
/** Everything that comes out in whole parts. No number of crews is also what each of them needs: then the question would answer itself. */
const draughts: readonly (Draught & { each: number })[] = [6, 8, 10, MOST.parts].flatMap((whole) =>
  [2, 3, 4, 5].flatMap((easy) =>
    [2, 3, 4, 5, 6]
      .filter((each) => {
        const many = whole / each;
        const long = whole / (easy + 1);
        const even = Number.isInteger(many) && Number.isInteger(long);
        return even && many > 1 && many <= MOST.crews && many !== each && long > 1;
      })
      .map((each) => ({ whole, easy, each })),
  ),
);
const halves: Step = { by: "halves" };
/** Her songs. Where it is always so many less, what is left in the end is never that same number. */
const songs: Record<Level, readonly (readonly [Step, readonly number[]])[]> = {
  0: [[halves, [4, MOST.notes]], [less(1), [5, 6, 7]], [less(2), [7, MOST.notes]]], // biome-ignore format: in a line
  1: [[halves, [MOST.notes]], [less(1), [6, 7]], [less(2), [7, MOST.notes]], [less(3), [7, MOST.notes]]], // biome-ignore format: in a line
};
function less(n: number): Step {
  return { by: "less", less: n };
}
const sings = (level: Level) =>
  songs[level].flatMap(([step, all]) => all.map((full) => ({ step, songs: songsOf(step, full) })));

export function planOf({ seed, level }: Seed): Plan {
  const random = seeded(seed);
  const [good, some, gas] = shuffled(tunnels, random) as [Tunnel, Tunnel, Tunnel];
  const small = draughts.filter((d) => level || d.each < 5);
  return {
    fire: oneOf(["near", "far"] as const, random),
    ...oneOf(small, random),
    ...oneOf(sings(level), random),
    at: [good, some, gas],
  };
}

/** What one would know again: the wind and its crews, her song, and where the gas hides. */
export const marksOf = ({ whole, easy, each, songs, at, fire }: Plan) =>
  [`${whole} ${easy} ${each}`, `${songs}`, `${at}`, fire] as const;
export type Marks = ReturnType<typeof marksOf>;
/** So many of the last ones don't come again: of the winds and the songs, and of where the gas was. */
const LATELY = [4, 4, 2, 0] as const;

/** Another mine than the last ones. */
export function freshSeed(level: Level, lately: readonly Marks[], random: Random): Seed {
  let it: Seed = { seed: 0, level };
  for (let i = 0; i < 200; i++) {
    it = { seed: Math.floor(random() * 2 ** 31), level };
    const marks = marksOf(planOf(it));
    const old = LATELY.some((n, k) => n && lately.slice(-n).some((was) => was[k] === marks[k]));
    if (!old) break;
  }
  return it;
}
