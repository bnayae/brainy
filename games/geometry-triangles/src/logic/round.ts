import { answerOf, type Item } from "./item";
import { type Kind, kindOf } from "./triangle";

export type Stage = Item["stage"];
export const PER_ROUND = 5;
/** Four of five shows that the subject was learned. A guess gets there about once in 22 tries. */
export const LEARNED = 4;

export interface Answer {
  /** What was chosen first. In practice more tries come after it. */
  first: number;
  right: boolean;
}
export interface Round {
  stage: Stage;
  items: Item[];
  index: number;
  answers: Answer[];
  /** Wrong tries on this task since the last help. */
  misses: number[];
  /** ask: waiting for an answer. shown: the corner shows what the chosen one is. together: a triangle like it is solved together. */
  phase: "ask" | "shown" | "together" | "right" | "over";
  /** What was chosen last. */
  chosen: number | null;
}

const shuffled = <T>(a: T[], random: () => number) =>
  a
    .map((v) => [random(), v] as const)
    .sort((x, y) => x[0] - y[0])
    .map((x) => x[1]);
const hard = (t: Item) =>
  -Math.min(
    ...t.things.filter((x) => kindOf(x.angles) !== "right").map((x) => Math.abs(Math.max(...x.angles) - 90)),
  );

/**
 * Five tasks that weren't played yet: roofs first and turned statues after them, each part from easy to hard,
 * and all three kinds are asked. `used` remembers what was played, until everything was.
 */
export function newRound(pool: Item[], stage: Stage, used: Set<Item>, random = Math.random): Round {
  const mine = pool.filter((t) => t.stage === stage);
  const take = (stand: Item["stand"], n: number, asked: Item[]) => {
    const all = mine.filter((t) => t.stand === stand);
    if (all.filter((t) => !used.has(t)).length < n) for (const t of all) used.delete(t);
    const free = shuffled(
      all.filter((t) => !used.has(t)),
      random,
    );
    const got: Item[] = [];
    while (got.length < n && free.length) {
      const times = (k: Kind) => [...asked, ...got].filter((t) => t.ask === k).length;
      const least = Math.min(...free.map((t) => times(t.ask)));
      got.push(
        ...free.splice(
          free.findIndex((t) => times(t.ask) === least),
          1,
        ),
      );
    }
    for (const t of got) used.add(t);
    return got.sort((a, b) => hard(a) - hard(b));
  };
  const roofs = take("roof", stage === "practice" ? 3 : 2, []);
  const statues = take("statue", PER_ROUND - roofs.length, roofs).map((t) => ({
    ...t,
    things: shuffled(t.things, random) as Item["things"],
  }));
  return {
    stage,
    items: [...roofs, ...statues],
    index: 0,
    answers: [],
    misses: [],
    phase: "ask",
    chosen: null,
  };
}

export const taskOf = (r: Round) => r.items[r.index] as Item;

export function choose(r: Round, chosen: number): Round {
  if (r.phase !== "ask" || r.misses.includes(chosen)) return r;
  const right = chosen === answerOf(taskOf(r));
  const answers = r.answers[r.index] ? r.answers : [...r.answers, { first: chosen, right }];
  if (r.stage === "test") return next({ ...r, answers, chosen });
  if (right) return { ...r, answers, chosen, phase: "right" };
  return { ...r, answers, chosen, misses: [...r.misses, chosen], phase: "shown" };
}

/** After the help: try again alone. After the second miss a triangle like it is solved together first. */
export function goOn(r: Round): Round {
  if (r.phase === "shown") return r.misses.length > 1 ? { ...r, phase: "together" } : { ...r, phase: "ask" };
  // Solved together. The marks go, or only one answer would be left.
  if (r.phase === "together") return { ...r, phase: "ask", misses: [], chosen: null };
  if (r.phase === "right") return next(r);
  return r;
}
/** Whoever walks away from what was told: it closes, and the next thing waits. */
export function moveOn(r: Round): Round {
  if (r.phase !== "shown" && r.phase !== "together") return goOn(r);
  // After two misses only one answer would be left, so without the help the marks go too.
  const misses = r.misses.length > 1 ? [] : r.misses;
  return { ...r, phase: "ask", misses, chosen: null };
}
/**
 * Somebody walked on to where others stand, and nothing was done with this one yet: the next one of those is asked now, and
 * this one waits for its turn. All of them are still asked, and none of them twice.
 */
export function cameTo(r: Round, stand: Item["stand"]): Round {
  if (r.phase !== "ask" || r.misses.length || taskOf(r).stand === stand) return r;
  const i = r.items.findIndex((t, k) => k > r.index && t.stand === stand);
  const item = r.items[i];
  if (!item) return r;
  const items = r.items.filter((_, k) => k !== i);
  items.splice(r.index, 0, item);
  return { ...r, items };
}
function next(r: Round): Round {
  if (r.index + 1 === r.items.length) return { ...r, phase: "over" };
  return { ...r, index: r.index + 1, misses: [], chosen: null, phase: "ask" };
}

export const correct = (r: Round) => r.answers.filter((a) => a.right).length;
/** The kinds that were mixed up: what was asked for, and what was chosen instead. */
export function mixedUp(r: Round): Kind[] {
  const kinds = new Set<Kind>();
  r.answers.forEach((a, i) => {
    const t = r.items[i] as Item;
    if (a.right) return;
    kinds.add(t.ask);
    kinds.add(kindOf((t.things[a.first] as Item["things"][0]).angles));
  });
  return (["right", "acute", "obtuse"] as const).filter((k) => kinds.has(k));
}

/** How it goes, for whoever listens around the game. */
export function soFar(r: Round) {
  const test = r.stage === "test";
  return {
    wrong: r.answers.filter((a) => !a.right).length + r.misses.length,
    right: test ? correct(r) : r.index + Number(r.phase === "right" || r.phase === "over"),
    over: r.phase === "over",
    at: r.stage,
  };
}
