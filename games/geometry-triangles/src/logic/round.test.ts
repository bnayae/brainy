import { Lately } from "@brainy/game-sdk";
import { expect, test } from "vitest";
import triangles from "../packs/triangles.json";
import { answerOf, type Item, item, nameOf } from "./item";
import { lesson } from "./lesson";
import { trianglesOf } from "./made";
import {
  choose,
  correct,
  goOn,
  mixedUp,
  namesIn,
  newRound,
  PER_ROUND,
  type Round,
  soFar,
  taskOf,
} from "./round";
import { summaryOf } from "./summary";
import { ACUTE_TO, kindOf, measure, OBTUSE_FROM, onBase, turned } from "./triangle";

/** The same chances every time. */
function chance(seed: number) {
  let n = seed * 7919 + 1;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
}
const nothing = () => new Lately(undefined, 30);
const written = triangles.items as Item[];
/** Those that are written as an example, and many that are made. */
const pool = [
  ...written,
  ...Array.from(
    { length: 400 },
    (_, i) => newRound(i % 2 ? "test" : "practice", nothing(), chance(i)).items,
  ).flat(),
];
const wrong = (r: Round) =>
  [0, 1, 2].find((i) => i !== answerOf(taskOf(r)) && !r.misses.includes(i)) as number;
const start = (stage: "practice" | "test") => newRound(stage, nothing());

test("no triangle of the test appears in the practice", () => {
  const made = pool.slice(written.length);
  const names = (stage: string) =>
    new Set(made.filter((t) => t.stage === stage).flatMap((t) => t.things.map((x) => nameOf(x.angles))));
  const test = names("test");
  expect([...names("practice")].filter((n) => test.has(n))).toEqual([]);
});

test("one look tells the kind: no angle that is asked about is nearly 90, wherever a triangle is shown", () => {
  const look = (angles: Item["things"][0]["angles"], turn: number | undefined, where: string) => {
    // As it is drawn, and not only as it is written.
    const big = Math.max(...measure(turn === undefined ? onBase(angles, 4) : turned(angles, turn, 3)));
    const kind = kindOf(angles);
    if (kind === "right") expect(big, where).toBeCloseTo(90, 6);
    if (kind === "obtuse") expect(big, where).toBeGreaterThanOrEqual(OBTUSE_FROM - 1e-6);
    if (kind === "acute") expect(big, where).toBeLessThanOrEqual(ACUTE_TO + 1e-6);
  };
  expect([OBTUSE_FROM, ACUTE_TO]).toEqual([120, 70]);
  for (const t of pool) for (const x of t.things) look(x.angles, x.turn, `${t.stage} ${nameOf(x.angles)}`);
  for (const s of lesson) if (s.angles) look(s.angles, undefined, `lesson ${s.id}`);
  let r = start("test");
  while (r.phase !== "over") r = choose(r, wrong(r));
  for (const m of summaryOf(r).mixed) look(m.shape.angles, m.shape.turn, `summary ${m.title}`);
  // A new task that breaks the rule is turned away.
  const [t] = pool as [Item];
  const near = (angles: number[]) =>
    item.safeParse({ ...t, things: [{ angles: [90, 31, 59] }, { angles: [20, 40, 120] }, { angles }] })
      .success;
  expect([near([55, 55, 70]), near([55, 54, 71])]).toEqual([true, false]);
});

test("whatever is made fits what is asked: one of each kind, whole degrees, and the right one in each place", () => {
  const places = [0, 0, 0];
  for (const t of pool) {
    expect(item.safeParse(t).error, JSON.stringify(t)).toBeUndefined();
    places[answerOf(t)] = (places[answerOf(t)] ?? 0) + 1;
  }
  for (const n of places) expect(n / pool.length).toBeGreaterThan(0.28);
});

test("the acute triangles aren't all alike, and there are many of each kind", () => {
  for (const stage of ["practice", "test"] as const) {
    const [right, obtuse, acute] = (["right", "obtuse", "acute"] as const).map((k) => trianglesOf(stage, k));
    expect(right?.length).toBeGreaterThan(11);
    expect(obtuse?.length).toBeGreaterThan(50);
    expect(acute?.length).toBeGreaterThan(40);
    // From one that is narrow to one with three sides that are nearly equal.
    const small = acute?.map((a) => Math.min(...a)) ?? [];
    expect(Math.min(...small)).toBeLessThanOrEqual(42);
    expect(Math.max(...small)).toBeGreaterThanOrEqual(59);
  }
});

test("a round goes from roofs to statues, asks for every kind, and brings other triangles than the last ones", () => {
  for (const stage of ["practice", "test"] as const)
    for (let seed = 1; seed <= 50; seed++) {
      const lately = nothing();
      const random = chance(seed);
      let before: string[] = [];
      for (let i = 0; i < 6; i++) {
        const { items } = newRound(stage, lately, random);
        expect(items).toHaveLength(PER_ROUND);
        expect(items.map((t) => t.stand).join()).toMatch(/^(roof,)+(statue,?)+$/);
        expect(new Set(items.map((t) => t.ask)).size).toBe(3);
        const names = namesIn(items);
        expect(new Set(names).size).toBe(PER_ROUND * 3);
        expect(before.filter((n) => names.includes(n))).toEqual([]);
        before = names;
        lately.add(...names);
      }
    }
});

test("practice: a miss shows what was chosen, and the second one leads to solving together", () => {
  let r = choose(start("practice"), wrong(start("practice")));
  r = start("practice");
  r = choose(r, wrong(r));
  expect(r.phase).toBe("shown");
  expect(r.index).toBe(0);
  r = goOn(r);
  expect(r.phase).toBe("ask");
  expect(choose(r, r.misses[0] as number)).toBe(r); // the marked one can't be chosen again
  r = goOn(choose(r, wrong(r)));
  expect(r.phase).toBe("together");
  r = goOn(r);
  expect(r).toMatchObject({ phase: "ask", misses: [], index: 0 });
  r = choose(r, answerOf(taskOf(r)));
  expect(r.phase).toBe("right");
  r = goOn(r);
  expect(r.index).toBe(1);
  expect(correct(r)).toBe(0);
});

test("test: it goes on after a miss, and ends with what was mixed up", () => {
  let r = start("test");
  const missed = taskOf(r);
  const chosen = wrong(r);
  r = choose(r, chosen);
  expect(r).toMatchObject({ phase: "ask", index: 1 });
  while (r.phase !== "over") r = choose(r, answerOf(taskOf(r)));
  expect(correct(r)).toBe(4);
  expect(new Set(mixedUp(r))).toEqual(
    new Set([missed.ask, kindOf((missed.things[chosen] as Item["things"][0]).angles)]),
  );
});

test("whoever listens hears how it goes: each miss and each right one adds to it, until the round is over", () => {
  let r = start("practice");
  const seen = [soFar(r)];
  const then = (next: Round) => {
    r = next;
    seen.push(soFar(r));
  };
  then(choose(r, wrong(r)));
  then(goOn(r));
  then(choose(r, wrong(r)));
  expect(seen.map((s) => s.wrong)).toEqual([0, 2, 2, 3]);
  // One like it is solved together, and then it is tried again.
  then(goOn(r));
  then(goOn(r));
  then(choose(r, answerOf(taskOf(r))));
  expect(soFar(r)).toMatchObject({ right: 1, over: false, at: "practice" });
  while (r.phase !== "over") then(r.phase === "ask" ? choose(r, answerOf(taskOf(r))) : goOn(r));
  expect(soFar(r)).toMatchObject({ right: PER_ROUND, over: true });
  let t = start("test");
  t = choose(choose(t, answerOf(taskOf(t))), wrong(t));
  expect(soFar(t)).toMatchObject({ at: "test", over: false });
});
