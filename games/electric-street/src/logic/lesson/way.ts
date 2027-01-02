import { dice } from "./dice";
import { type Exercise, STAGES, type StageId, TOP } from "./exercise";
import { face, KINDS, kindsOf, make, picture } from "./make";

/** Where the player is in one stage. It belongs to the player and never to a school class, and nothing is ever taken away. */
export interface Rung {
  level: number;
  /** How many in a row went well at this level, without a mistake and without help. */
  run: number;
  /** The kinds that went well at the highest level: each of them shows another side of the ability. */
  knows: readonly string[];
  /** Nothing went wrong yet: who knows it already is soon where there is something to learn. */
  fast: boolean;
}
export const ground: Rung = { level: 0, run: 0, knows: [], fast: true };
const UP = 2;
const DOWN = 3;

/** After an exercise. `missed`: how many times it didn't work out. `helped`: whether an example was looked at. */
export function after(rung: Rung, e: Exercise, missed: number, helped: boolean): Rung {
  const clean = !missed && !helped;
  if (missed >= DOWN) return { ...rung, level: Math.max(0, rung.level - 1), run: 0, fast: false };
  if (!clean) return { ...rung, run: 0, fast: false };
  const knows = e.level === TOP && !rung.knows.includes(e.kind) ? [...rung.knows, e.kind] : rung.knows;
  const run = rung.run + 1;
  const up = rung.level < TOP && (rung.fast || run >= UP);
  return { level: up ? rung.level + 1 : rung.level, run: up ? 0 : run, knows, fast: rung.fast };
}
/** The ability is there: at the highest level every kind went well at the first try and without help. */
export const able = (stage: StageId, rung: Rung) => kindsOf(stage, TOP).every((k) => rung.knows.includes(k));

/** The next stage that the player can't do yet. All of them are open all the time, and this is only the way that is lit. */
export const next = (rungs: Readonly<Partial<Record<StageId, Rung>>>): StageId | null =>
  STAGES.find((s) => !able(s, rungs[s] ?? ground)) ?? null;

/** How many are remembered, so that the same one doesn't come back. */
const LATELY = 12;
/** The next exercise: a kind that isn't known yet and wasn't the last one, as far as there is such, and a new circuit. */
export function draw(
  stage: StageId,
  rung: Rung,
  lately: readonly Exercise[],
  seed: number,
): { exercise: Exercise; lately: Exercise[] } {
  const d = dice(seed);
  const kinds = kindsOf(stage, rung.level);
  const last = lately.at(-1)?.kind;
  const begins = !last && !rung.level && !rung.run ? kinds.filter((k) => KINDS[stage][k]?.first) : [];
  const open = kinds.filter((k) => rung.level < TOP || !rung.knows.includes(k));
  const from =
    [begins, open.filter((k) => k !== last), open, kinds.filter((k) => k !== last), kinds].find(
      (k) => k.length,
    ) ?? kinds;
  const circuits = new Set(lately.map(face));
  const pictures = new Set(lately.map(picture));
  // At the first steps there are few circuits, and then at least it is laid in another way.
  const tries = Array.from({ length: 24 }, () => make(stage, d.pick(from), rung.level, d.whole(1, 2 ** 30)));
  const exercise = (tries.find((e) => !circuits.has(face(e))) ??
    tries.find((e) => !pictures.has(picture(e))) ??
    tries[0]) as Exercise;
  return { exercise, lately: [...lately, exercise].slice(-LATELY) };
}
