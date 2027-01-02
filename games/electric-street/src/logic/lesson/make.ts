import { dice } from "./dice";
import { type Exercise, type KindOf, type Made, STAGES, type StageId, TOP } from "./exercise";
import { fuses } from "./kinds/fuse";
import { law } from "./kinds/law";
import { loop } from "./kinds/loop";
import { ohms } from "./kinds/ohms";
import { power } from "./kinds/power";
import { same } from "./kinds/same";
import { source } from "./kinds/source";
import { volts } from "./kinds/volts";
import { ways } from "./kinds/ways";

/** All the kinds of exercise, by stage. A kind is a rule that makes them, and there is no list of ready ones anywhere. */
export const KINDS: Readonly<Record<StageId, Readonly<Record<string, KindOf>>>> = {
  loop,
  source,
  same,
  volts,
  ohms,
  ways,
  law,
  power,
  fuse: fuses,
};
/** What a stage asks at a level. */
export const kindsOf = (stage: StageId, level: number) =>
  Object.entries(KINDS[stage])
    .filter(([, k]) => k.from <= level)
    .map(([name]) => name);

/** One is said as a word, and after the thing: "אמפר אחד" and never "1 אמפר". */
const ONE: readonly (readonly [RegExp, string])[] = [
  [/(^|[^\d½¼¾⅓⅔])1 (וולט|אמפר|אוהם|ואט|ג'ול)(?![א-ת־])/g, "$1$2 אחד"],
  [/(^|[^\d])1 שעות/g, "$1שעה אחת"],
];
const said = (s: string) => ONE.reduce((t, [from, to]) => t.replace(from, to), s);
const spoken = (m: Made): Made => ({
  ...m,
  ask: said(m.ask),
  because: said(m.because),
  how: m.how.map(said),
  choices: m.choices.map((c) => ({ ...c, name: said(c.name), tells: said(c.tells) })),
});

/** Chance brings a circuit without a single clear answer now and then, and then it is thrown again. */
const THROWS = 400;
export function make(stage: StageId, kind: string, level: number, seed: number): Exercise {
  const how = KINDS[stage][kind];
  if (!how) throw new Error(`no kind ${kind} at ${stage}`);
  const d = dice(seed * 31 + STAGES.indexOf(stage) * 7 + level);
  for (let i = 0; i < THROWS; i++) {
    const made = how.make(d, level);
    const laid = { side: d.whole(0, 3), mirror: d.chance(50) };
    if (made) return { id: `${stage}:${kind}:${level}:${seed}`, stage, kind, level, laid, ...spoken(made) };
  }
  throw new Error(`no exercise came out: ${stage} ${kind} ${level} ${seed}`);
}
/** The very same one again, from its name. */
export function again(id: string): Exercise {
  const [stage, kind, level, seed] = id.split(":");
  return make(stage as StageId, kind as string, Number(level), Number(seed));
}

/** What an exercise looks like, without its seed: two with the same face are the same one for the player. */
export const face = (e: Exercise) => JSON.stringify([e.boards, e.ask, e.answer]);
/** How it looks on the wall. */
export const picture = (e: Exercise) => face(e) + JSON.stringify(e.laid);
const nameOf = (e: Exercise) => e.choices.find((c) => c.id === e.answer)?.name ?? "";

/**
 * Another one of the same kind for help, which is solved there step by step. It is never harder, and never with the
 * answer of the exercise itself: help teaches how, and doesn't solve.
 */
export function alike(e: Exercise, turn = 0): Exercise {
  const own = nameOf(e);
  const seed = Number(e.id.split(":")[3]);
  let some: Exercise | null = null;
  for (let i = 1; i < 60; i++) {
    const other = make(
      e.stage,
      e.kind,
      Math.min(e.level, Math.max(KINDS[e.stage][e.kind]?.from ?? 0, e.level - 1)),
      seed + 1000 * (turn + 1) + i,
    );
    if (face(other) === face(e)) continue;
    some ??= other;
    if (nameOf(other) !== own) return other;
  }
  return some as Exercise;
}
export { TOP };
