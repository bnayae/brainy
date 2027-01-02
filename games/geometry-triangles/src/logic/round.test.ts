import { expect, test } from "vitest";
import triangles from "../packs/triangles.json";
import { answerOf, type Item, item, nameOf } from "./item";
import { lesson } from "./lesson";
import { choose, correct, goOn, mixedUp, newRound, PER_ROUND, type Round, soFar, taskOf } from "./round";
import { summaryOf } from "./summary";
import { ACUTE_TO, kindOf, measure, OBTUSE_FROM, onBase, turned } from "./triangle";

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

test("the acute triangles aren't all alike", () => {
  const acute = pool.flatMap((t) => t.things).filter((x) => kindOf(x.angles) === "acute");
  expect(new Set(acute.map((x) => nameOf(x.angles))).size).toBe(acute.length);
  // From one that is narrow to one with three equal sides.
  const small = acute.map((x) => Math.min(...x.angles));
  expect(Math.min(...small)).toBeLessThanOrEqual(42);
  expect(Math.max(...small)).toBe(60);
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
