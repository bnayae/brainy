import { expect, test } from "vitest";
import triangles from "../packs/triangles.json";
import { answerOf, type Item, nameOf } from "./item";
import { choose, correct, goOn, mixedUp, newRound, PER_ROUND, type Round, taskOf } from "./round";
import { kindOf } from "./triangle";

const pool = triangles.items as Item[];
const wrong = (r: Round) =>
  [0, 1, 2].find((i) => i !== answerOf(taskOf(r)) && !r.misses.includes(i)) as number;
const start = (stage: "practice" | "test") => newRound(pool, stage, new Set());

test("no triangle of the test appears in the practice", () => {
  const names = (stage: string) =>
    new Set(pool.filter((t) => t.stage === stage).flatMap((t) => t.things.map((x) => nameOf(x.angles))));
  const test = names("test");
  expect([...names("practice")].filter((n) => test.has(n))).toEqual([]);
});

test("a round goes from roofs to statues, asks for every kind, and doesn't repeat what was played", () => {
  for (const stage of ["practice", "test"] as const) {
    const used = new Set<Item>();
    const first = newRound(pool, stage, used);
    expect(first.items).toHaveLength(PER_ROUND);
    expect(first.items.map((t) => t.stand).join()).toMatch(/^(roof,)+(statue,?)+$/);
    expect(new Set(first.items.map((t) => t.ask)).size).toBe(3);
    const before = new Set(used);
    newRound(pool, stage, used);
    expect(before.size).toBe(PER_ROUND);
    expect(used.size).toBe(PER_ROUND * 2);
    for (let i = 0; i < 20; i++) expect(newRound(pool, stage, used).items).toHaveLength(PER_ROUND);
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
